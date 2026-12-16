#!/usr/bin/env python3
"""Extract the WordPress WXR export and its media into the static site."""

import json
import shutil
import tarfile
import xml.etree.ElementTree as ET
from pathlib import Path, PurePosixPath
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "source" / "wordpress-exports"
MEDIA_DIR = ROOT / "public" / "media"
CONTENT_DIR = ROOT / "public" / "content"
EXPORT_PATH = SOURCE_DIR / "extracted-content.json"
NS = {
    "content": "http://purl.org/rss/1.0/modules/content/",
    "dc": "http://purl.org/dc/elements/1.1/",
    "excerpt": "http://wordpress.org/export/1.2/excerpt/",
    "wp": "http://wordpress.org/export/1.2/",
}


def text(element, path, default=""):
    value = element.findtext(path, default=default, namespaces=NS)
    return value.strip() if value else default


def extract_media(archive_path):
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    extracted = 0
    with tarfile.open(archive_path, "r:*") as archive:
        for member in archive:
            if not member.isfile():
                continue
            relative = PurePosixPath(member.name)
            if relative.is_absolute() or ".." in relative.parts:
                raise ValueError(f"Unsafe media path in archive: {member.name}")
            destination = MEDIA_DIR.joinpath(*relative.parts)
            destination.parent.mkdir(parents=True, exist_ok=True)
            source = archive.extractfile(member)
            if source is None:
                raise OSError(f"Could not read archived file: {member.name}")
            with source, destination.open("wb") as target:
                shutil.copyfileobj(source, target)
            extracted += 1
    return extracted


def export_item(item):
    terms = []
    for term in item.findall("category"):
        terms.append(
            {
                "domain": term.get("domain", ""),
                "nicename": term.get("nicename", ""),
                "name": term.text or "",
            }
        )

    metadata = []
    for entry in item.findall("wp:postmeta", NS):
        metadata.append(
            {
                "key": text(entry, "wp:meta_key"),
                "value": text(entry, "wp:meta_value"),
            }
        )

    comments = []
    for comment in item.findall("wp:comment", NS):
        comments.append(
            {
                "id": text(comment, "wp:comment_id"),
                "author": text(comment, "wp:comment_author"),
                "authorEmail": text(comment, "wp:comment_author_email"),
                "authorUrl": text(comment, "wp:comment_author_url"),
                "date": text(comment, "wp:comment_date"),
                "content": text(comment, "wp:comment_content"),
                "approved": text(comment, "wp:comment_approved"),
                "type": text(comment, "wp:comment_type"),
                "parentId": text(comment, "wp:comment_parent"),
                "userId": text(comment, "wp:comment_user_id"),
            }
        )

    attachment_url = text(item, "wp:attachment_url")
    uploads_marker = "/wp-content/uploads/"
    attachment_path = urlparse(attachment_url).path
    local_path = (
        "media/" + attachment_path.split(uploads_marker, 1)[1]
        if uploads_marker in attachment_path
        else ""
    )

    return {
        "id": text(item, "wp:post_id"),
        "type": text(item, "wp:post_type"),
        "status": text(item, "wp:status"),
        "title": text(item, "title"),
        "slug": text(item, "wp:post_name"),
        "link": text(item, "link"),
        "date": text(item, "wp:post_date"),
        "modified": text(item, "wp:post_modified"),
        "creator": text(item, "dc:creator"),
        "parentId": text(item, "wp:post_parent"),
        "excerpt": text(item, "excerpt:encoded"),
        "contentHtml": text(item, "content:encoded"),
        "attachmentUrl": attachment_url,
        "localPath": local_path,
        "terms": terms,
        "metadata": metadata,
        "comments": comments,
        "sourceXml": ET.tostring(item, encoding="unicode"),
    }


def export_taxonomy(term):
    return {
        "id": text(term, "wp:term_id"),
        "slug": text(term, "wp:category_nicename") or text(term, "wp:tag_slug"),
        "parent": text(term, "wp:category_parent"),
        "name": text(term, "wp:cat_name") or text(term, "wp:tag_name"),
        "description": text(term, "wp:category_description"),
    }


def main():
    xml_files = list(SOURCE_DIR.glob("*.xml"))
    if not xml_files:
        raise FileNotFoundError(f"No WordPress XML export found in {SOURCE_DIR}")

    exports = []
    for path in xml_files:
        root = ET.parse(path).getroot()
        channel = root.find("channel")
        if channel is None:
            continue
        items = channel.findall("item")
        exports.append((len(items), path, root, channel, items))
    if not exports:
        raise ValueError("The WordPress XML files contain no export items")

    _, source_path, root, channel, items = max(exports, key=lambda entry: entry[0])
    extracted_count = 0
    archive_path = SOURCE_DIR / "media-export.tar"
    if archive_path.exists():
        extracted_count = extract_media(archive_path)

    records = [export_item(item) for item in items]
    grouped = {
        "posts": [entry for entry in records if entry["type"] == "post"],
        "pages": [entry for entry in records if entry["type"] == "page"],
        "media": [entry for entry in records if entry["type"] == "attachment"],
        "otherItems": [
            entry
            for entry in records
            if entry["type"] not in {"post", "page", "attachment"}
        ],
    }
    export = {
        "schemaVersion": 1,
        "sourceFile": source_path.name,
        "mediaArchive": archive_path.name if archive_path.exists() else None,
        "extractedMediaFiles": extracted_count,
        "site": {
            "title": text(channel, "title"),
            "link": text(channel, "link"),
            "description": text(channel, "description"),
            "language": text(channel, "language"),
        },
        "counts": {
            "items": len(records),
            **{name: len(entries) for name, entries in grouped.items()},
        },
        **grouped,
    }

    authors = []
    for author in channel.findall("wp:author", NS):
        authors.append(
            {
                "id": text(author, "wp:author_id"),
                "login": text(author, "wp:author_login"),
                "email": text(author, "wp:author_email"),
                "displayName": text(author, "wp:author_display_name"),
                "firstName": text(author, "wp:author_first_name"),
                "lastName": text(author, "wp:author_last_name"),
                "url": text(author, "wp:author_url"),
            }
        )

    export["wordpress"] = {
        "wxrVersion": text(channel, "wp:wxr_version"),
        "baseSiteUrl": text(channel, "wp:base_site_url"),
        "baseBlogUrl": text(channel, "wp:base_blog_url"),
        "generator": text(channel, "generator"),
        "authors": authors,
        "categories": [
            export_taxonomy(term)
            for term in channel.findall("wp:category", NS)
        ],
        "tags": [
            export_taxonomy(term)
            for term in channel.findall("wp:tag", NS)
        ],
        "terms": [
            ET.tostring(term, encoding="unicode")
            for term in channel.findall("wp:term", NS)
        ],
        "image": {
            "title": text(channel, "image/title"),
            "url": text(channel, "image/url"),
            "link": text(channel, "image/link"),
        },
        "siteSettingsXml": (
            ET.tostring(channel.find("wp:site", NS), encoding="unicode")
            if channel.find("wp:site", NS) is not None
            else ""
        ),
    }

    SOURCE_DIR.mkdir(parents=True, exist_ok=True)
    output_path = EXPORT_PATH
    with output_path.open("w", encoding="utf-8", newline="\n") as output:
        json.dump(export, output, ensure_ascii=False, indent=2)
        output.write("\n")

    print(f"Read {source_path.name}: {len(records)} WordPress items")
    if archive_path.exists():
        print(f"Extracted {extracted_count} media files to {MEDIA_DIR.relative_to(ROOT)}")
    print(f"Wrote normalized export to {output_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

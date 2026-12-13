"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import PlatformCrudView from "./PlatformCrudView";
import { contentCmsSections } from "./configs";
import BlogSection from "./BlogSection";

// CMS content management (content-cms): content types keep the
// configured CRUD screen; entries are the Botble-style blog admin
// (posts/categories/tags with the full-page post editor, BLOG-01).
export default function ContentCmsSection({ section }: { section: string }) {
  useTranslation(); // re-render (and rebuild configs) on language switch
  if (section === "entries") return <BlogSection />;
  if (section === "types") {
    return <PlatformCrudView config={contentCmsSections()["types"]} />;
  }
  return <PlatformCrudView config={contentCmsSections()["types"]} />;
}

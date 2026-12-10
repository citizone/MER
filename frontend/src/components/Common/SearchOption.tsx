import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "reactstrap";

//SimpleBar
import SimpleBar from "simplebar-react";

import {
  searchEntities,
  searchQuickCommands,
  searchScreens,
  type SearchGroup,
  type SearchHit,
} from "@/lib/mer/globalSearch";

// ─────────────────────────────────────────────────────────────────────────────
// Global search (FE-UP26) in the template's SearchOption box: same
// markup/classes as Velzon, real MER results — Vietnamese quick
// commands, permission-filtered admin screens, and live customers /
// products / orders grouped by source (lib/mer/globalSearch).
// Matching ignores Vietnamese diacritics; Ctrl/Cmd+K focuses the box;
// Enter opens the first result; entity API failures never break it.
// ─────────────────────────────────────────────────────────────────────────────

const SearchOption = () => {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [entityGroups, setEntityGroups] = useState<SearchGroup[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestSeq = useRef(0);

  // Ctrl/Cmd+K focuses the search box from anywhere in the admin.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Live entity groups, debounced; stale responses are dropped.
  useEffect(() => {
    const term = searchTerm.trim();
    if (term.length < 2) {
      setEntityGroups([]);
      return;
    }
    const seq = ++requestSeq.current;
    const timer = setTimeout(() => {
      searchEntities(term)
        .then(groups => {
          if (requestSeq.current === seq) setEntityGroups(groups);
        })
        .catch(() => {
          if (requestSeq.current === seq) setEntityGroups([]);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const groups = useMemo<SearchGroup[]>(() => {
    const result: SearchGroup[] = [];
    const commands = searchQuickCommands(searchTerm);
    if (commands.length > 0) result.push({ title: "Lệnh nhanh", hits: commands });
    const screens = searchScreens(searchTerm);
    if (screens.length > 0) result.push({ title: "Màn hình", hits: screens });
    result.push(...entityGroups);
    return result;
  }, [searchTerm, entityGroups]);

  const firstHit: SearchHit | undefined = groups[0]?.hits[0];

  const close = () => setOpen(false);

  const onKeyDownPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (firstHit) {
        close();
        router.push(firstHit.href);
      }
    }
  };

  return (
    <React.Fragment>
      <form
        className="app-search d-none d-md-block"
        onSubmit={e => e.preventDefault()}
      >
        <div className="position-relative">
          <Input
            type="text"
            className="form-control"
            placeholder="Tìm kiếm… (Ctrl+K)"
            id="search-options"
            innerRef={inputRef}
            value={searchTerm}
            autoComplete="off"
            onKeyDown={onKeyDownPress}
            onChange={e => {
              setSearchTerm(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(close, 150)}
          />
          <span className="mdi mdi-magnify search-widget-icon"></span>
          {searchTerm && (
            <span
              className="mdi mdi-close-circle search-widget-icon search-widget-icon-close"
              id="search-close-options"
              role="button"
              aria-label="Xóa tìm kiếm"
              onMouseDown={e => {
                e.preventDefault();
                setSearchTerm("");
                inputRef.current?.focus();
              }}
            ></span>
          )}
        </div>
        <div
          className={`dropdown-menu dropdown-menu-lg${open ? " show" : ""}`}
          id="search-dropdown"
        >
          <SimpleBar style={{ height: "320px" }}>
            {groups.length === 0 && (
              <div className="dropdown-item bg-transparent text-wrap text-muted">
                Không tìm thấy kết quả cho “{searchTerm}”. Thử “tạo đơn”,
                “mở kho” hoặc “khách hàng”.
              </div>
            )}
            {groups.map(group => (
              <React.Fragment key={group.title}>
                <div className="dropdown-header mt-2">
                  <h6 className="text-overflow text-muted mb-1 text-uppercase">
                    {group.title}
                  </h6>
                </div>
                {group.hits.map((hit, index) => (
                  <Link
                    key={`${hit.href}-${index}`}
                    href={hit.href}
                    className="dropdown-item notify-item"
                    onClick={close}
                  >
                    <i
                      className={
                        hit.icon + " align-middle fs-xl text-muted me-2"
                      }
                    ></i>
                    <span>{hit.label}</span>
                    {hit.sublabel && (
                      <span className="text-muted fs-12 ms-2">
                        {hit.sublabel}
                      </span>
                    )}
                  </Link>
                ))}
              </React.Fragment>
            ))}
          </SimpleBar>
        </div>
      </form>
    </React.Fragment>
  );
};

export default SearchOption;

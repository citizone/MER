"use client";
import React, { useEffect, useState } from "react";
import {
  UncontrolledDropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
} from "reactstrap";

//i18n
import i18n, { changeLanguage } from "@common/data/i18n";
import { useTranslation } from "react-i18next";
import languages from "@common/data/languages";
import Image from "next/image";

const LanguageDropdown = () => {
  const { t } = useTranslation();
  const [selectedLang, setSelectedLang] = useState("vi");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const currentLanguage = localStorage.getItem("I18N_LANGUAGE");
      // Only Vietnamese and English ship; migrate anything stored by
      // an older build to Vietnamese.
      if (currentLanguage === "vi" || currentLanguage === "en") {
        setSelectedLang(currentLanguage);
      } else {
        localStorage.setItem("I18N_LANGUAGE", "vi");
        setSelectedLang("vi");
      }
    }
  }, []);

  useEffect(() => {
    const onChanged = (lng: string) =>
      setSelectedLang(lng.startsWith("en") ? "en" : "vi");
    i18n.on("languageChanged", onChanged);
    return () => {
      i18n.off("languageChanged", onChanged);
    };
  }, []);

  const changeLanguageAction = (lang: any) => {
    // Persisted + <html lang> synced by the i18n languageChanged
    // listener; every useTranslation screen re-renders.
    changeLanguage(lang === "en" ? "en" : "vi");
    setSelectedLang(lang);
  };

  const selected =
    languages[selectedLang as keyof typeof languages] ?? languages.vi;

  return (
    <React.Fragment>
      <UncontrolledDropdown
        nav
        inNavbar
        className="ms-1 topbar-head-dropdown header-item"
      >
        <DropdownToggle
          className="btn btn-icon btn-topbar btn-ghost-secondary rounded-circle"
          tag="button"
          aria-label={t("mer.shell.language")}
          title={t("mer.shell.language")}
        >
          {selected.flag && (
            <Image
              src={selected.flag}
              alt={selected.label}
              height={20}
              width={20}
              className="rounded"
            />
          )}
        </DropdownToggle>
        <DropdownMenu className="notify-item language py-2">
          {(Object.keys(languages) as (keyof typeof languages)[]).map(key => (
            <DropdownItem
              key={key}
              onClick={() => changeLanguageAction(key)}
              className={`notify-item ${
                selectedLang === key ? "active" : "none"
              }`}
            >
              {languages[key].flag && (
                <Image
                  src={languages[key].flag}
                  alt={languages[key].label}
                  className="me-2 rounded"
                  height={20}
                  width={20}
                />
              )}
              <span className="align-middle">
                {languages[key].label}
              </span>
            </DropdownItem>
          ))}
        </DropdownMenu>
      </UncontrolledDropdown>
    </React.Fragment>
  );
};

export default LanguageDropdown;

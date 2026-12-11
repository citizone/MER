import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { logoutUser } from "@slices/auth/login/thunk";
import type { AppDispatch } from "@slices/store";
import {
  UncontrolledDropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
} from "reactstrap";
import { getStoredSession } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";

// Header profile menu: real signed-in session (display name + email)
// and real MER routes only — the template demo links (messages,
// taskboard, balance, lock screen…) pointed at pages that do not exist
// in this admin and have been removed.
const ProfileDropdown = () => {
  const { t } = useTranslation();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const session = getStoredSession();
    if (session) {
      setUserName(session.displayName || session.email || "");
      setUserEmail(session.email || "");
    }
  }, []);

  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const handleLogout = () => {
    dispatch(logoutUser());
    router.push("/login");
  };

  const displayName = userName || t("mer.shell.merUser");
  const initials = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]!.toUpperCase())
    .join("");

  return (
    <React.Fragment>
      <UncontrolledDropdown
        nav
        inNavbar
        className="ms-sm-3 header-item topbar-user"
      >
        <DropdownToggle tag="button" type="button" className="btn">
          <span className="d-flex align-items-center">
            <span className="avatar-xs">
              <span className="avatar-title rounded-circle bg-primary-subtle text-primary">
                {initials || "M"}
              </span>
            </span>
            <span className="text-start ms-xl-2">
              <span className="d-none d-xl-inline-block ms-1 fw-medium user-name-text">
                {displayName}
              </span>
              <span className="d-none d-xl-block ms-1 fs-12 text-muted user-name-sub-text">
                {userEmail}
              </span>
            </span>
          </span>
        </DropdownToggle>
        <DropdownMenu className="dropdown-menu-end">
          <h6 className="dropdown-header">
            {t("mer.shell.greeting", { name: displayName })}
          </h6>
          <DropdownItem className="p-0">
            <Link href="/profile" className="dropdown-item">
              <i className="mdi mdi-account-circle text-muted fs-16 align-middle me-1"></i>
              <span className="align-middle">{t("mer.shell.profile")}</span>
            </Link>
          </DropdownItem>
          <DropdownItem className="p-0">
            <Link href="/profile?tab=settings" className="dropdown-item">
              <i className="mdi mdi-cog-outline text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle">
                {t("mer.shell.profileSettings")}
              </span>
            </Link>
          </DropdownItem>
          <DropdownItem className="p-0">
            <Link href="/dashboard" className="dropdown-item">
              <i className="mdi mdi-view-dashboard-outline text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle">{t("mer.shell.dashboard")}</span>
            </Link>
          </DropdownItem>
          <DropdownItem className="p-0">
            <Link href="/modules/user-accounts/roles" className="dropdown-item">
              <i className="mdi mdi-shield-account-outline text-muted fs-16 align-middle me-1"></i>{" "}
              <span className="align-middle">
                {t("mer.shell.rolesPermissions")}
              </span>
            </Link>
          </DropdownItem>
          <div className="dropdown-divider"></div>
          <DropdownItem tag="div" className="p-0">
            <button
              type="button"
              onClick={handleLogout}
              className="dropdown-item"
            >
              <i className="mdi mdi-logout text-muted fs-16 align-middle me-1" />{" "}
              <span className="align-middle" data-key="t-logout">
                {t("mer.shell.logout")}
              </span>
            </button>
          </DropdownItem>
        </DropdownMenu>
      </UncontrolledDropdown>
    </React.Fragment>
  );
};

export default ProfileDropdown;

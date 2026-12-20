import React from "react";
import Link from "next/link";
import { Col, Row } from "reactstrap";

export interface BreadCrumbTrailItem {
  label: string;
  href?: string;
}

interface BreadCrumbProps {
  title: string;
  pageTitle: string;
  /** Real parent link (CATALOG-FIX-2012: no more dead "#" breadcrumb). */
  pageTitleHref?: string;
  /** Optional full trail; overrides pageTitle when provided. */
  trail?: BreadCrumbTrailItem[];
}

const BreadCrumb = ({
  title,
  pageTitle,
  pageTitleHref,
  trail,
}: BreadCrumbProps) => {
  const items: BreadCrumbTrailItem[] =
    trail && trail.length > 0
      ? trail
      : [{ label: pageTitle, href: pageTitleHref }];
  return (
    <React.Fragment>
      <Row>
        <Col xs={12}>
          <div className="page-title-box d-sm-flex align-items-center justify-content-between">
            <h4 className="mb-sm-0">{title}</h4>

            <div className="page-title-right">
              <ol className="breadcrumb m-0">
                {items.map((item, index) => (
                  <li
                    key={`${item.label}-${index}`}
                    className="breadcrumb-item"
                  >
                    {item.href ? (
                      <Link href={item.href}>{item.label}</Link>
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </li>
                ))}
                <li className="breadcrumb-item active">{title}</li>
              </ol>
            </div>
          </div>
        </Col>
      </Row>
    </React.Fragment>
  );
};

export default BreadCrumb;

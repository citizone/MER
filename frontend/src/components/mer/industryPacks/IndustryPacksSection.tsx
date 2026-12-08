"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  applyPack,
  comparePacks,
  getConfiguration,
  industryPacksOrgId,
  listApplications,
  listPacks,
  type IndustryPack,
  type PackApplication,
  type PackComparison,
  type TenantConfiguration,
} from "@/lib/mer/industryPacks";

// ─────────────────────────────────────────────────────────────────────────────
// industry-packs admin screens (frontend Phase 5 — Industry, FE-13).
// Submenus: industry-packs / compare / configuration / applications.
// ─────────────────────────────────────────────────────────────────────────────

const formatValue = (value: unknown): string => {
  if (value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const PacksView = () => {
  const orgId = useOrgId(industryPacksOrgId);
  const [packs, setPacks] = useState<IndustryPack[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPacks(await listPacks(orgId));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      {!packs ? (
        <Spinner size="sm" />
      ) : (
        <Row>
          {packs.map(pack => (
            <Col xl={6} key={pack.code} className="mb-4">
              <Card className="h-100 mb-0">
                <CardBody>
                  <div className="d-flex align-items-start gap-2">
                    <div className="flex-grow-1">
                      <h5 className="card-title mb-1">{pack.name}</h5>
                      <div className="text-muted fs-12 mb-2">
                        Mã gói: <span className="font-monospace">{pack.code}</span> ·
                        Ngành: {pack.industry}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      color="primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setError(null);
                        setSuccess(null);
                        try {
                          await applyPack(orgId!, pack.code);
                          setSuccess(
                            `Đã áp dụng gói ${pack.name} cho tổ chức (áp dụng lại cùng gói là idempotent — không nhân đôi).`
                          );
                        } catch (e) {
                          setError(errText(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Áp dụng gói
                    </Button>
                  </div>
                  <p className="fs-13">{pack.description}</p>
                  <h6 className="fs-13">Module đề xuất ({pack.recommendedModules.length})</h6>
                  <div className="d-flex flex-wrap gap-1 mb-3">
                    {pack.recommendedModules.map(slug => (
                      <Badge key={slug} color="light" className="text-dark font-monospace fs-11">
                        {slug}
                      </Badge>
                    ))}
                  </div>
                  <h6 className="fs-13">Thiết lập khởi tạo</h6>
                  <div className="table-responsive">
                    <Table size="sm" className="mb-3">
                      <tbody>
                        {Object.entries(pack.settings).map(([key, value]) => (
                          <tr key={key}>
                            <td className="font-monospace fs-11">{key}</td>
                            <td className="fs-12">{formatValue(value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                  <h6 className="fs-13">Dữ liệu mẫu (seed)</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {pack.seedDatasets.map(ds => (
                      <Badge key={ds} color="info" className="font-monospace fs-11">
                        {ds}
                      </Badge>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </Col>
          ))}
          {packs.length === 0 && (
            <Col>
              <p className="text-muted">Chưa có gói ngành nào.</p>
            </Col>
          )}
        </Row>
      )}
      <p className="text-muted fs-12">
        Gói ngành là mẫu (template) do nền tảng phát hành — không sửa được từ
        màn hình này. Khi áp dụng, module + thiết lập được &quot;đóng
        băng&quot; vào bản ghi áp dụng của tổ chức, nên mẫu thay đổi sau này
        không làm đổi cấu hình đang chạy.
      </p>
    </React.Fragment>
  );
};

const CompareView = () => {
  const orgId = useOrgId(industryPacksOrgId);
  const [packs, setPacks] = useState<IndustryPack[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [comparison, setComparison] = useState<PackComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    void (async () => {
      try {
        const list = await listPacks(orgId);
        setPacks(list);
        if (list.length >= 2) {
          setA(list[0].code);
          setB(list[1].code);
        }
      } catch (e) {
        setError(errText(e));
      }
    })();
  }, [orgId]);

  const run = async () => {
    if (!orgId || !a || !b || a === b) {
      setError("Chọn hai gói khác nhau để so sánh.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setComparison(await comparePacks(orgId, a, b));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">So sánh hai gói ngành</h5>
          <Row className="align-items-end">
            <Col md={5}>
              <label className="form-label">Gói A</label>
              <Input type="select" value={a} onChange={e => setA(e.target.value)}>
                {packs.map(p => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={5}>
              <label className="form-label">Gói B</label>
              <Input type="select" value={b} onChange={e => setB(e.target.value)}>
                {packs.map(p => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={2}>
              <Button color="primary" disabled={busy} onClick={() => void run()}>
                So sánh
              </Button>
            </Col>
          </Row>
          {comparison && (
            <React.Fragment>
              <Row className="mt-4">
                <Col md={4}>
                  <h6>Chỉ có ở {comparison.a}</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {comparison.modulesOnlyInA.map(slug => (
                      <Badge key={slug} color="primary" className="font-monospace fs-11">
                        {slug}
                      </Badge>
                    ))}
                    {comparison.modulesOnlyInA.length === 0 && (
                      <span className="text-muted fs-12">Không có</span>
                    )}
                  </div>
                </Col>
                <Col md={4}>
                  <h6>Module chung</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {comparison.commonModules.map(slug => (
                      <Badge key={slug} color="light" className="text-dark font-monospace fs-11">
                        {slug}
                      </Badge>
                    ))}
                    {comparison.commonModules.length === 0 && (
                      <span className="text-muted fs-12">Không có</span>
                    )}
                  </div>
                </Col>
                <Col md={4}>
                  <h6>Chỉ có ở {comparison.b}</h6>
                  <div className="d-flex flex-wrap gap-1">
                    {comparison.modulesOnlyInB.map(slug => (
                      <Badge key={slug} color="success" className="font-monospace fs-11">
                        {slug}
                      </Badge>
                    ))}
                    {comparison.modulesOnlyInB.length === 0 && (
                      <span className="text-muted fs-12">Không có</span>
                    )}
                  </div>
                </Col>
              </Row>
              <h6 className="mt-4">Khác biệt thiết lập</h6>
              {comparison.settingDiffs.length === 0 ? (
                <p className="text-muted fs-12">Hai gói dùng cùng thiết lập.</p>
              ) : (
                <div className="table-responsive">
                  <Table size="sm" className="align-middle">
                    <thead>
                      <tr>
                        <th>Khoá thiết lập</th>
                        <th>{comparison.a}</th>
                        <th>{comparison.b}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.settingDiffs.map(diff => (
                        <tr key={diff.key}>
                          <td className="font-monospace fs-11">{diff.key}</td>
                          <td className="fs-12">{formatValue(diff.a)}</td>
                          <td className="fs-12">{formatValue(diff.b)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ConfigurationView = () => {
  const orgId = useOrgId(industryPacksOrgId);
  const [config, setConfig] = useState<TenantConfiguration | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    void (async () => {
      try {
        setConfig(await getConfiguration(orgId));
      } catch (e) {
        setError(errText(e));
      }
    })();
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {!config ? (
        <Spinner size="sm" />
      ) : (
        <Row>
          <Col xl={6}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">
                  Module đang bật ({config.enabledModules.length})
                </h5>
                <div className="d-flex flex-wrap gap-1 mb-3">
                  {config.enabledModules.map(slug => (
                    <Badge key={slug} color="light" className="text-dark font-monospace fs-11">
                      {slug}
                    </Badge>
                  ))}
                  {config.enabledModules.length === 0 && (
                    <span className="text-muted">
                      Chưa áp dụng gói nào — tổ chức đang chạy cấu hình mặc định.
                    </span>
                  )}
                </div>
                <h6>Các gói đang hiệu lực</h6>
                {config.applications.map(app => (
                  <p key={app.id} className="mb-1 fs-13">
                    <Badge color="success" className="me-2">
                      {app.packCode}
                    </Badge>
                    áp dụng lúc {fmtTime(app.createdAt)}
                    {app.appliedBy && ` · bởi ${app.appliedBy}`}
                  </p>
                ))}
                {config.applications.length === 0 && (
                  <p className="text-muted fs-13 mb-0">Chưa có gói nào.</p>
                )}
              </CardBody>
            </Card>
          </Col>
          <Col xl={6}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Thiết lập hiệu lực (đã hợp nhất)</h5>
                {Object.keys(config.settings).length === 0 ? (
                  <p className="text-muted mb-0">Chưa có thiết lập nào từ gói ngành.</p>
                ) : (
                  <div className="table-responsive">
                    <Table size="sm" className="align-middle mb-0">
                      <tbody>
                        {Object.entries(config.settings).map(([key, value]) => (
                          <tr key={key}>
                            <td className="font-monospace fs-11">{key}</td>
                            <td className="fs-12">{formatValue(value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                )}
                <p className="text-muted fs-12 mt-3 mb-0">
                  Khi nhiều gói cùng đặt một khoá, gói áp dụng sau thắng (hợp
                  nhất theo thứ tự áp dụng).
                </p>
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}
    </React.Fragment>
  );
};

const ApplicationsView = () => {
  const orgId = useOrgId(industryPacksOrgId);
  const [page, setPage] = useState<PageResult<PackApplication> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listApplications(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lịch sử áp dụng gói</h5>
          {!page ? (
            <Spinner size="sm" />
          ) : (
            <React.Fragment>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead>
                    <tr>
                      <th>Gói</th>
                      <th>Trạng thái</th>
                      <th>Số module bật</th>
                      <th>Người áp dụng</th>
                      <th>Thời điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map(app => (
                      <tr key={app.id}>
                        <td className="fw-medium font-monospace">{app.packCode}</td>
                        <td>
                          <Badge color={app.status === "applied" ? "success" : "secondary"}>
                            {app.status === "applied" ? "Đang hiệu lực" : "Đã bị thay thế"}
                          </Badge>
                        </td>
                        <td>{app.enabledModules.length}</td>
                        <td>{app.appliedBy ?? "—"}</td>
                        <td>{fmtTime(app.createdAt)}</td>
                      </tr>
                    ))}
                    {page.items.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có lần áp dụng nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
              <Pager page={page} onChange={setPageNum} />
            </React.Fragment>
          )}
          <p className="text-muted fs-12 mt-3 mb-0">
            Áp dụng một gói khác ngành không gỡ gói cũ — các gói xếp lớp lên
            nhau. Áp dụng lại cùng một gói sau khi đã có gói khác chen vào sẽ
            tạo bản ghi mới và bản ghi cũ của gói đó chuyển sang &quot;đã bị
            thay thế&quot;.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const IndustryPacksSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    "industry-packs": "Gói ngành (industry packs)",
    compare: "So sánh gói ngành",
    configuration: "Cấu hình tổ chức từ gói ngành",
    applications: "Lịch sử áp dụng gói",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Gói ngành"}
          pageTitle="Ngành · Gói ngành"
        />
        {section === "industry-packs" && <PacksView />}
        {section === "compare" && <CompareView />}
        {section === "configuration" && <ConfigurationView />}
        {section === "applications" && <ApplicationsView />}
      </div>
    </div>
  );
};

export default IndustryPacksSection;

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card, CardBody, Col, Input, Row, Table } from "reactstrap";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import { notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  fnbOrgId,
  listCafeDebts,
  listCafeDishCosts,
  listCafeIngredients,
  saveCafeBankSettings,
  upsertCafeIngredient,
  type CafeDebt,
  type CafeDishCost,
  type CafeIngredient,
} from "@/lib/mer/fnb";

/**
 * Cafe database panel: ingredients, debts and VietQR bank settings
 * backed by the normalized cafe_* Postgres tables (migration 016),
 * rendered with the template_admin (Velzon/reactstrap) components.
 */
const CafeDatabasePanel = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(fnbOrgId);
  const [ingredients, setIngredients] = useState<CafeIngredient[]>([]);
  const [debts, setDebts] = useState<CafeDebt[]>([]);
  const [dishCosts, setDishCosts] = useState<CafeDishCost[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    unit: "g",
    stockQuantity: "",
    unitCostVnd: "",
  });
  const [bank, setBank] = useState({
    bankBin: "",
    accountNumber: "",
    accountName: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const [ings, dbs, costs] = await Promise.all([
        listCafeIngredients(orgId),
        listCafeDebts(orgId),
        listCafeDishCosts(orgId),
      ]);
      setIngredients(ings);
      setDebts(dbs);
      setDishCosts(costs);
      setError("");
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addIngredient = async () => {
    try {
      await upsertCafeIngredient(orgId, {
        code: form.code.trim(),
        name: form.name.trim(),
        unit: form.unit.trim(),
        stockQuantity: Number(form.stockQuantity) || 0,
        unitCostVnd: Number(form.unitCostVnd) || 0,
      });
      notifySuccess(t("mer.fnb.cafeIngredientSaved"));
      setForm({
        code: "",
        name: "",
        unit: "g",
        stockQuantity: "",
        unitCostVnd: "",
      });
      await load();
    } catch (e) {
      notifyError(errText(e));
    }
  };

  const saveBank = async () => {
    try {
      await saveCafeBankSettings(orgId, bank);
      notifySuccess(t("mer.fnb.cafeBankSaved"));
    } catch (e) {
      notifyError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">
                {t("mer.fnb.cafeIngredients")}
              </h5>
              <div className="table-responsive">
                <Table className="align-middle table-nowrap mb-0">
                  <thead>
                    <tr>
                      <th>{t("mer.fnb.cafeCode")}</th>
                      <th>{t("mer.fnb.name")}</th>
                      <th>{t("mer.fnb.cafeStock")}</th>
                      <th>{t("mer.fnb.cafeUnitCost")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ingredients.map(i => (
                      <tr key={i.id}>
                        <td>{i.code}</td>
                        <td className="fw-medium">{i.name}</td>
                        <td>
                          {fmtNum(Number(i.stock_quantity))} {i.unit}
                        </td>
                        <td>{fmtVnd(Number(i.unit_cost_vnd))}</td>
                      </tr>
                    ))}
                    {ingredients.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          {t("mer.fnb.cafeNoIngredients")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
              <Row className="g-2 mt-3">
                <Col md={2}>
                  <Input
                    placeholder={t("mer.fnb.cafeCode")}
                    value={form.code}
                    onChange={e => setForm({ ...form, code: e.target.value })}
                  />
                </Col>
                <Col md={4}>
                  <Input
                    placeholder={t("mer.fnb.name")}
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <Input
                    placeholder={t("mer.fnb.cafeUnit")}
                    value={form.unit}
                    onChange={e => setForm({ ...form, unit: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <Input
                    type="number"
                    placeholder={t("mer.fnb.cafeStock")}
                    value={form.stockQuantity}
                    onChange={e =>
                      setForm({ ...form, stockQuantity: e.target.value })
                    }
                  />
                </Col>
                <Col md={2}>
                  <Button color="primary" onClick={addIngredient}>
                    {t("mer.fnb.cafeAdd")}
                  </Button>
                </Col>
              </Row>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.fnb.cafeDebts")}</h5>
              {debts.length === 0 ? (
                <p className="text-muted mb-0">{t("mer.fnb.cafeNoDebts")}</p>
              ) : (
                debts.map(d => (
                  <div
                    key={d.id}
                    className="d-flex justify-content-between py-2 border-bottom"
                  >
                    <span>
                      {d.party_name}
                      <span className="text-muted"> · {d.reference_code}</span>
                    </span>
                    <strong>{fmtVnd(Number(d.remaining_vnd))}</strong>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.fnb.cafeDishCost")}</h5>
              {dishCosts.length === 0 ? (
                <p className="text-muted mb-0">{t("mer.fnb.cafeNoDishCost")}</p>
              ) : (
                dishCosts.map(d => (
                  <div
                    key={d.dish_sku}
                    className="d-flex justify-content-between py-2 border-bottom"
                  >
                    <span>
                      {d.dish_name}
                      <span className="text-muted"> · {d.dish_sku}</span>
                    </span>
                    <strong>
                      {fmtVnd(Number(d.ingredient_cost_per_dish_vnd))}
                    </strong>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">{t("mer.fnb.cafeBank")}</h5>
              <Row className="g-2">
                <Col md={4}>
                  <Input
                    placeholder={t("mer.fnb.cafeBankBin")}
                    value={bank.bankBin}
                    onChange={e =>
                      setBank({ ...bank, bankBin: e.target.value })
                    }
                  />
                </Col>
                <Col md={8}>
                  <Input
                    placeholder={t("mer.fnb.cafeAccountNumber")}
                    value={bank.accountNumber}
                    onChange={e =>
                      setBank({ ...bank, accountNumber: e.target.value })
                    }
                  />
                </Col>
                <Col md={8}>
                  <Input
                    placeholder={t("mer.fnb.cafeAccountName")}
                    value={bank.accountName}
                    onChange={e =>
                      setBank({ ...bank, accountName: e.target.value })
                    }
                  />
                </Col>
                <Col md={4}>
                  <Button color="primary" onClick={saveBank}>
                    {t("mer.fnb.cafeSave")}
                  </Button>
                </Col>
              </Row>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

export default CafeDatabasePanel;

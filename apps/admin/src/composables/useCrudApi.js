/**
 * Composable dùng chung cho CRUD API: list, get, create, update, delete.
 * @param {string} basePath - Đường dẫn API (vd: 'api/core/users')
 */
import axios from "axios";
import { buildBackendUrl } from "@/composables/useAdminDataApi.js";

export function useCrudApi(basePath) {
    const endpoint = (suffix = "") => buildBackendUrl(`${basePath}${suffix}`);

    const getList = async (params = {}) => {
        const { data } = await axios.get(endpoint(), { params }).catch(() => ({ data: { data: [], total: 0 } }));
        return { list: data?.data ?? [], total: data?.total ?? 0 };
    };

    const getOne = async (id) => {
        const { data } = await axios.get(endpoint(`/${id}`)).catch(() => ({ data: null }));
        return data?.data ?? null;
    };

    const create = async (payload) => {
        const { data } = await axios.post(endpoint(), payload);
        return data;
    };

    const update = async (id, payload) => {
        const { data } = await axios.put(endpoint(`/${id}`), payload);
        return data;
    };

    const remove = async (id) => {
        await axios.delete(endpoint(`/${id}`));
    };

    return { getList, getOne, create, update, remove };
}

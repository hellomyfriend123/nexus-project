import type { PageResponse } from '../../../services/api/client';

export const ADMIN_PAGE_SIZE = 20;

export type AdminPageInfo = Pick<PageResponse<unknown>, 'totalElements' | 'totalPages'>;

export const EMPTY_ADMIN_PAGE_INFO: AdminPageInfo = {
  totalElements: 0,
  totalPages: 0,
};

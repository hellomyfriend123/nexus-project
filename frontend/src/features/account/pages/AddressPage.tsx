import { Link } from 'react-router-dom';
import AccountPage from '../../../shared/components/AccountLayout/AccountPage';
import { ADDRESS_MAX } from '../../../services/api/buyer';
import { useAccountProfile, type AccountRole } from '../hooks/useAccountProfile';
import AccountFormSkeleton from '../components/AccountFormSkeleton';
import { LoadingRegion } from '../../../shared/components/Loading';

/**
 * Shipping address editor.
 *
 * The backend stores exactly one address: a single `users.address` string (max 255) written
 * through PUT .../profile. There is no address entity, so this page deliberately offers one
 * text field — no address book, no default-address switch.
 */
export default function AddressPage({ role }: { role: AccountRole }) {
  const account = useAccountProfile(role);

  const remaining = ADDRESS_MAX - account.draft.address.trim().length;
  const loadingState = account.loadError ? 'error' : account.loading ? 'initial-loading' : account.profile ? 'ready' : 'empty';

  return (
    <AccountPage title="Địa chỉ nhận hàng" description="Địa chỉ này được điền sẵn khi bạn đặt hàng.">
      <LoadingRegion label="Đang tải địa chỉ nhận hàng" state={loadingState} skeleton={<AccountFormSkeleton fields={1} address />} retry={account.loadError ? account.retry : undefined}>
      {account.loadError ? <div className="nx-account__form" role="alert"><p className="nx-account__error">{account.loadError}</p></div> : !account.profile ? <div className="nx-account__form"><p className="nx-account__hint">Đăng nhập để lưu địa chỉ nhận hàng.</p><Link className="nx-button nx-button-primary" to="/login">Đăng nhập</Link></div> :
      <form
        className="nx-account__form"
        noValidate
        onSubmit={event => { event.preventDefault(); void account.save(); }}
      >
        <div className="nx-account__field">
          <label htmlFor="account-address">Địa chỉ</label>
          <textarea
            id="account-address"
            rows={3}
            maxLength={ADDRESS_MAX}
            value={account.draft.address}
            disabled={account.saving}
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
            onChange={event => account.update('address', event.target.value)}
          />
          <p className="nx-account__hint">Còn {remaining} ký tự. Để trống để xoá địa chỉ đã lưu.</p>
        </div>
        {account.saveError && <p className="nx-account__error" role="alert">{account.saveError}</p>}
        {account.saved && !account.saveError && <p className="nx-account__status" role="status">Đã lưu địa chỉ.</p>}
        <div className="nx-account__actions">
          <button type="submit" className="nx-button nx-button-primary" disabled={account.saving}>
            {account.saving ? 'Đang lưu…' : 'Lưu địa chỉ'}
          </button>
        </div>
      </form>
      }
      </LoadingRegion>
    </AccountPage>
  );
}

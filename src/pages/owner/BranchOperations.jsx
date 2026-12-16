import { useCallback, useEffect, useState } from 'react'
import { Building2, Plus, Users, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { getLocale } from '../../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function BranchOperations({ request, restaurant, isDemo = false }) {
  const [data, setData] = useState({ branches: [], tables: [], staff: [], quotas: { maxBranches: 0, maxStaff: 0 } })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await request('/api/owner/branches'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => { Promise.resolve().then(() => loadData()) }, [loadData])

  const submit = async (event, endpoint, method, successMessage) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const body = Object.fromEntries(formData.entries())
    const activeField = form.elements.namedItem('isActive')
    if (activeField) body.isActive = activeField.checked
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(endpoint, { method, body })
      if (method === 'POST') form.reset()
      setNotice(successMessage)
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateBranch = (event, branch) => {
    return submit(event, `/api/owner/branches/${branch.id}`, 'PATCH', `${branch.name} branch updated.`)
  }

  const updateTable = (event, table) =>
    submit(event, `/api/owner/tables/${table.id}`, 'PATCH', `Table ${table.table_number} updated.`)

  const updateStaff = (event, staff) =>
    submit(event, `/api/owner/staff/${staff.id}`, 'PATCH', `${staff.full_name}'s access updated.`)

  const downloadQr = (table) => {
    const svg = document.getElementById(`table-qr-${table.id}`)
    if (!svg) {
      setError('The table QR code could not be found.')
      return
    }
    const file = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${restaurant.slug}-table-${table.table_number}.svg`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const tableUrl = (table) => isDemo
    ? `${window.location.origin}/demo/store?table=${encodeURIComponent(table.qr_token)}`
    : `${window.location.origin}/store/${restaurant.slug}?table=${encodeURIComponent(table.qr_token)}`
  const branchLimitReached = data.quotas.maxBranches > 0 && data.quotas.activeBranches >= data.quotas.maxBranches
  const staffLimitReached = data.quotas.maxStaff > 0 && data.quotas.activeStaff >= data.quotas.maxStaff
  const copyTableLink = async (table) => {
    try {
      await navigator.clipboard.writeText(tableUrl(table))
      setNotice(`Link copied for table ${table.table_number}.`)
    } catch (copyError) {
      setError(`Unable to copy the table link: ${copyError.message}`)
    }
  }

  return (
    <section className="owner-page branch-operations">
      <div className="section-heading"><div><span className="eyebrow">MULTI-LOCATION OPERATIONS</span><h2>Branches, dining tables & team</h2><p>Keep each location’s orders and staff access organized. Table QR codes open the menu at the correct branch and table.</p></div></div>
      {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button type="button" onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}
      {loading ? <div className="empty-state">Loading branch and team settings…</div> : <>
        <div className="branch-summary-grid">
          <article><span>Active branches</span><strong>{data.quotas.activeBranches} / {data.quotas.maxBranches || 'unlimited'}</strong></article>
          <article><span>Active dining tables</span><strong>{data.tables.filter((table) => table.is_active).length}</strong></article>
          <article><span>Active staff members</span><strong>{data.quotas.activeStaff} / {data.quotas.maxStaff || 'unlimited'}</strong></article>
        </div>
        <div className="section-heading"><div><h2>Restaurant branches</h2><p>Sales and order counts are reported separately for each location.</p></div></div>
        <form className="branch-create-form" onSubmit={(event) => submit(event, '/api/owner/branches', 'POST', 'Branch added.')}>
          <label>Branch name<input name="name" required maxLength="80" placeholder="Dhanmondi branch" /></label>
          <label>Branch code<input name="code" required maxLength="32" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="dhanmondi" /></label>
          <label>Address<input name="address" maxLength="500" placeholder="Street address" /></label>
          <label>Phone<input name="phone" type="tel" maxLength="40" placeholder="Branch phone" /></label>
          <button className="primary-button" disabled={busy || branchLimitReached}><Building2 size={15} /> Add branch</button>
        </form>
        {branchLimitReached && <p className="subtle-copy">Your current subscription plan has reached its active branch limit. Contact the platform administrator to change your plan.</p>}
        <div className="branch-card-list">{data.branches.map((branch) => <form className="branch-card" key={branch.id} onSubmit={(event) => updateBranch(event, branch)}>
          <div className="branch-card-heading"><div><strong>{branch.name}</strong>{branch.is_primary && <span className="branch-primary-tag">MAIN</span>}</div><span className={`subscription-chip ${branch.is_active ? 'active' : 'expired'}`}>{branch.is_active ? 'active' : 'inactive'}</span></div>
          <div className="branch-card-stats"><span>{branch.orders_today} orders today</span><span>{money(branch.sales_today)} paid sales today</span><span>{branch.active_tables} active tables</span><span>{branch.active_staff} active staff</span></div>
          <div className="branch-edit-fields"><label>Name<input name="name" required maxLength="80" defaultValue={branch.name} /></label><label>Address<input name="address" maxLength="500" defaultValue={branch.address} /></label><label>Phone<input name="phone" type="tel" maxLength="40" defaultValue={branch.phone} /></label><label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(branch.is_active)} disabled={Boolean(branch.is_primary)} /> Active</label><button className="secondary-button small-button" disabled={busy}>Save branch</button></div>
        </form>)}</div>

        <div className="section-heading branch-section-heading"><div><h2>Dining tables & QR codes</h2><p>Customers scanning a table QR code land on the menu with branch and table preselected.</p></div></div>
        <form className="branch-create-form table-create-form" onSubmit={(event) => {
          const form = event.currentTarget
          const dataForm = new FormData(form)
          const branchId = dataForm.get('branchId')
          submit(event, `/api/owner/branches/${branchId}/tables`, 'POST', 'Dining table added.')
        }}>
          <label>Branch<select name="branchId" required>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <label>Table number<input name="tableNumber" required maxLength="20" placeholder="T-01" /></label>
          <label>Table name (optional)<input name="name" maxLength="50" placeholder="Window seat" /></label>
          <label>Capacity<input name="capacity" type="number" min="1" max="100" step="1" defaultValue="2" required /></label>
          <button className="primary-button" disabled={busy}><Plus size={15} /> Add table</button>
        </form>
        <div className="dining-table-grid">{data.tables.map((table) => <form className="dining-table-card" key={table.id} onSubmit={(event) => updateTable(event, table)}>
          <div className="dining-table-qr"><QRCodeSVG id={`table-qr-${table.id}`} value={tableUrl(table)} size={112} level="H" includeMargin /></div>
          <div className="dining-table-info"><strong>{table.name || `Table ${table.table_number}`}</strong><small>{table.branch_name} · capacity {table.capacity} · {table.active_orders} active orders</small><label>Table number<input name="tableNumber" required maxLength="20" defaultValue={table.table_number} /></label><label>Name<input name="name" maxLength="50" defaultValue={table.name} /></label><label>Capacity<input name="capacity" type="number" min="1" max="100" defaultValue={table.capacity} required /></label><label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(table.is_active)} /> Active</label><div className="dining-table-actions"><button type="button" className="secondary-button small-button" onClick={() => downloadQr(table)}>Download QR</button><button type="button" className="secondary-button small-button" onClick={() => copyTableLink(table)}>Copy link</button><button className="primary-button small-button" disabled={busy}>Save</button></div></div>
        </form>)}</div>

        <div className="section-heading branch-section-heading"><div><h2>Staff access</h2><p>Staff sign in with the Google account matching their work email. Waiters can take dine-in orders at their tables; kitchen staff can update preparation status.</p></div></div>
        <form className="branch-create-form staff-create-form" onSubmit={(event) => submit(event, '/api/owner/staff', 'POST', 'Staff account created.')}>
          <label>Full name<input name="name" required maxLength="100" placeholder="Staff member" /></label>
          <label>Google/work email<input name="email" type="email" required maxLength="254" placeholder="staff@example.com" autoComplete="email" /></label>
          <label>Phone number<input name="phone" type="tel" required maxLength="40" /></label>
          <label>Role<select name="role"><option value="manager">Manager</option><option value="cashier">Cashier</option><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option></select></label>
          <label>Branch<select name="branchId" required>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <button className="primary-button" disabled={busy || staffLimitReached}><Users size={15} /> Add staff</button>
        </form>
        {staffLimitReached && <p className="subtle-copy">Your current subscription plan has reached its active staff limit. Contact the platform administrator to change your plan.</p>}
        <div className="staff-access-list">{data.staff.map((staff) => <form className="staff-access-card" key={staff.id} onSubmit={(event) => updateStaff(event, staff)}>
          <div><strong>{staff.full_name}</strong><small>{staff.phone} · added {displayDate(staff.created_at)}</small></div>
          <label>Google/work email<input name="email" type="email" required maxLength="254" defaultValue={staff.email || ''} placeholder="staff@example.com" autoComplete="email" /></label>
          <label>Branch<select name="branchId" defaultValue={staff.branch_id}>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <label>Role<select name="role" defaultValue={staff.role}><option value="manager">Manager</option><option value="cashier">Cashier</option><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option></select></label>
          <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(staff.is_active)} /> Active</label>
          <button className="secondary-button small-button" disabled={busy}>Save access</button>
        </form>)}</div>
        <p className="subtle-copy">{isDemo ? 'Staff accounts created here are demo-only. Staff sign-in is not part of this interactive demo.' : <>Add a unique Google/work email for every staff member before they sign in at <a href="/staff" target="_blank" rel="noreferrer">/staff</a>. Their Google account email must match. Waiters can take orders at assigned-branch tables; kitchen staff can mark food ready; managers can manage the full order flow.</>}</p>
      </>}
    </section>
  )
}

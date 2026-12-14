import { useEffect, useState } from 'react'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  }).format(value)
}

function readToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(window.atob(payload))
  } catch {
    return null
  }
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')
  const [currentUser, setCurrentUser] = useState(() => {
    const savedToken = localStorage.getItem('token')
    return savedToken ? readToken(savedToken) : null
  })
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ username: '', password: '' })
  const [activeTab, setActiveTab] = useState('services')
  const [services, setServices] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingType, setEditingType] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const isAdmin = currentUser?.role === 'admin'

  const apiRequest = async (path, options = {}) => {
    const headers = { ...(options.headers || {}) }
    if (token) headers.Authorization = `Bearer ${token}`
    if (options.body) headers['Content-Type'] = 'application/json'

    const response = await fetch(`${API_BASE}${path}`, { ...options, headers })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || 'Permintaan gagal')
    return data
  }

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [serviceJson, orderJson] = await Promise.all([
        apiRequest('/services'),
        apiRequest('/service-orders'),
      ])
      setServices(serviceJson.data || [])
      setOrders(orderJson.data || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) loadData()
  }, [token])

  const submitAuth = async (event) => {
    event.preventEvent?.()
    event.preventDefault()
    setError('')
    try {
      if (authMode === 'register') {
        await apiRequest('/auth/register', {
          method: 'POST', body: JSON.stringify(authForm),
        })
        setAuthMode('login')
        setAuthForm((form) => ({ ...form, password: '' }))
        setError('Registrasi berhasil. Silakan login.')
        return
      }

      const data = await apiRequest('/auth/login', {
        method: 'POST', body: JSON.stringify(authForm),
      })
      const user = readToken(data.token)
      localStorage.setItem('token', data.token)
      setToken(data.token)
      setCurrentUser(user)
      setAuthForm({ username: '', password: '' })
    } catch (err) {
      setError(err.message)
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken('')
    setCurrentUser(null)
  }

  const openServiceForm = (item = null) => {
    setEditingType('service')
    setEditingItem(item ? { ...item } : { nama: '', deskripsi: '', hargaDasar: '' })
  }

  const openOrderForm = (item = null) => {
    setEditingType('order')
    setEditingItem(item ? {
      ...item,
      jenisServis: item.jenisServis?._id || item.jenisServis || '',
      detailKendaraan: item.detailKendaraan || { merk: '', tipe: '', tahun: '' },
    } : {
      platNomor: '', namaPelanggan: '', jenisServis: '', biaya: '', status: 'antre',
      detailKendaraan: { merk: '', tipe: '', tahun: '' },
    })
  }

  const saveItem = async (event) => {
    event.preventDefault()
    setError('')
    try {
      if (editingType === 'service') {
        const body = { ...editingItem, hargaDasar: Number(editingItem.hargaDasar) }
        const id = editingItem._id
        await apiRequest(id ? `/services/${id}` : '/services', {
          method: id ? 'PUT' : 'POST', body: JSON.stringify(body),
        })
      } else {
        const body = {
          ...editingItem,
          biaya: Number(editingItem.biaya),
          detailKendaraan: { ...editingItem.detailKendaraan, tahun: Number(editingItem.detailKendaraan.tahun) },
        }
        const id = editingItem._id
        await apiRequest(id ? `/service-orders/${id}` : '/service-orders', {
          method: id ? 'PUT' : 'POST', body: JSON.stringify(body),
        })
      }
      setEditingType(null)
      setEditingItem(null)
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteItem = async (type, item) => {
    if (!window.confirm(`Hapus ${type === 'service' ? 'jenis servis' : 'pesanan'} ini?`)) return
    setError('')
    try {
      await apiRequest(type === 'service' ? `/services/${item._id}` : `/service-orders/${item._id}`, {
        method: 'DELETE',
      })
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  if (!token) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">Sistem Bengkel</p>
          <h1>{authMode === 'login' ? 'Masuk ke aplikasi' : 'Daftar akun baru'}</h1>
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={submitAuth}>
            <label className="field">
              <span>Username</span>
              <input value={authForm.username} onChange={(event) => setAuthForm({ ...authForm, username: event.target.value })} required minLength={3} />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} required minLength={8} />
            </label>
            <button className="primary-button wide-button" type="submit">
              {authMode === 'login' ? 'Login' : 'Daftar'}
            </button>
          </form>
          <button className="text-button" type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError('') }}>
            {authMode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Login'}
          </button>
        </section>
      </main>
    )
  }

  const statusCount = (status) => orders.filter((order) => order.status === status).length

  return (
    <main className="app-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Dashboard Bengkel</p>
          <h1>Data Service Kendaraan</h1>
          <p className="user-info">Masuk sebagai <strong>{currentUser?.username}</strong> ({currentUser?.role})</p>
        </div>
        <div className="header-actions">
          <button className="refresh-button" type="button" onClick={loadData} disabled={loading}>{loading ? 'Memuat...' : 'Muat ulang'}</button>
          <button className="danger-outline-button" type="button" onClick={logout}>Keluar</button>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <section className="stats-grid">
        <article className="stat-card"><span>Jenis servis</span><strong>{services.length}</strong></article>
        <article className="stat-card"><span>Total pesanan</span><strong>{orders.length}</strong></article>
        <article className="stat-card"><span>Dalam antrean</span><strong>{statusCount('antre')}</strong></article>
        <article className="stat-card"><span>Selesai</span><strong>{statusCount('selesai')}</strong></article>
      </section>

      <div className="toolbar">
        <nav className="tabs">
          <button type="button" className={activeTab === 'services' ? 'active' : ''} onClick={() => setActiveTab('services')}>Jenis Servis</button>
          <button type="button" className={activeTab === 'orders' ? 'active' : ''} onClick={() => setActiveTab('orders')}>Pesanan Servis</button>
        </nav>
        {isAdmin && <button className="primary-button" type="button" onClick={() => activeTab === 'services' ? openServiceForm() : openOrderForm()}>
          + Tambah {activeTab === 'services' ? 'Servis' : 'Pesanan'}
        </button>}
      </div>

      <section className="data-card">
        {loading ? <div className="state-message">Memuat data dari API...</div> : activeTab === 'services' ? (
          <div className="table-wrapper">
            <table><thead><tr><th>Nama Servis</th><th>Deskripsi</th><th className="align-right">Harga Dasar</th>{isAdmin && <th className="align-right">Aksi</th>}</tr></thead>
              <tbody>{services.map((service) => (
                <tr key={service._id}><td><strong>{service.nama}</strong></td><td>{service.deskripsi}</td><td className="align-right">{formatRupiah(service.hargaDasar)}</td>{isAdmin && <td className="align-right"><button className="small-button" type="button" onClick={() => openServiceForm(service)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('service', service)}>Hapus</button></td>}</tr>
              ))}</tbody>
            </table>
            {services.length === 0 && <div className="state-message">Belum ada data servis.</div>}
          </div>
        ) : (
          <div className="table-wrapper">
            <table><thead><tr><th>Plat Nomor</th><th>Pelanggan</th><th>Kendaraan</th><th>Servis</th><th>Status</th><th className="align-right">Biaya</th>{isAdmin && <th className="align-right">Aksi</th>}</tr></thead>
              <tbody>{orders.map((order) => (
                <tr key={order._id}><td><strong>{order.platNomor}</strong></td><td>{order.namaPelanggan}</td><td>{order.detailKendaraan?.merk} {order.detailKendaraan?.tipe}</td><td>{order.jenisServis?.nama || '-'}</td><td><span className={`status status-${order.status}`}>{order.status}</span></td><td className="align-right">{formatRupiah(order.biaya)}</td>{isAdmin && <td className="align-right"><button className="small-button" type="button" onClick={() => openOrderForm(order)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('order', order)}>Hapus</button></td>}</tr>
              ))}</tbody>
            </table>
            {orders.length === 0 && <div className="state-message">Belum ada data pesanan.</div>}
          </div>
        )}
      </section>

      {editingType && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingType(null) }}>
        <section className="modal-card">
          <h2>{editingItem._id ? 'Edit' : 'Tambah'} {editingType === 'service' ? 'Jenis Servis' : 'Pesanan Servis'}</h2>
          <form onSubmit={saveItem}>
            {editingType === 'service' ? <>
              <label className="field"><span>Nama Servis</span><input value={editingItem.nama} onChange={(event) => setEditingItem({ ...editingItem, nama: event.target.value })} required /></label>
              <label className="field"><span>Deskripsi</span><input value={editingItem.deskripsi} onChange={(event) => setEditingItem({ ...editingItem, deskripsi: event.target.value })} required /></label>
              <label className="field"><span>Harga Dasar</span><input type="number" min="0" value={editingItem.hargaDasar} onChange={(event) => setEditingItem({ ...editingItem, hargaDasar: event.target.value })} required /></label>
            </> : <>
              <label className="field"><span>Plat Nomor</span><input value={editingItem.platNomor} onChange={(event) => setEditingItem({ ...editingItem, platNomor: event.target.value })} required /></label>
              <label className="field"><span>Nama Pelanggan</span><input value={editingItem.namaPelanggan} onChange={(event) => setEditingItem({ ...editingItem, namaPelanggan: event.target.value })} required /></label>
              <div className="form-grid"><label className="field"><span>Merk</span><input value={editingItem.detailKendaraan.merk} onChange={(event) => setEditingItem({ ...editingItem, detailKendaraan: { ...editingItem.detailKendaraan, merk: event.target.value } })} required /></label><label className="field"><span>Tipe</span><input value={editingItem.detailKendaraan.tipe} onChange={(event) => setEditingItem({ ...editingItem, detailKendaraan: { ...editingItem.detailKendaraan, tipe: event.target.value } })} required /></label><label className="field"><span>Tahun</span><input type="number" value={editingItem.detailKendaraan.tahun} onChange={(event) => setEditingItem({ ...editingItem, detailKendaraan: { ...editingItem.detailKendaraan, tahun: event.target.value } })} required /></label></div>
              <label className="field"><span>Jenis Servis</span><select value={editingItem.jenisServis} onChange={(event) => setEditingItem({ ...editingItem, jenisServis: event.target.value })} required><option value="">Pilih servis</option>{services.map((service) => <option key={service._id} value={service._id}>{service.nama}</option>)}</select></label>
              <label className="field"><span>Biaya</span><input type="number" min="0" value={editingItem.biaya} onChange={(event) => setEditingItem({ ...editingItem, biaya: event.target.value })} required /></label>
              <label className="field"><span>Status</span><select value={editingItem.status} onChange={(event) => setEditingItem({ ...editingItem, status: event.target.value })}><option value="antre">Antre</option><option value="dikerjakan">Dikerjakan</option><option value="selesai">Selesai</option></select></label>
            </>}
            <div className="modal-actions"><button className="refresh-button" type="button" onClick={() => setEditingType(null)}>Batal</button><button className="primary-button" type="submit">Simpan</button></div>
          </form>
        </section>
      </div>}
    </main>
  )
}

export default App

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
  const [authForm, setAuthForm] = useState({ username: '', password: '', confirmPassword: '' })
  const [activeTab, setActiveTab] = useState('services')
  const [services, setServices] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [validationErrors, setValidationErrors] = useState([])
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
    setValidationErrors([])
    try {
      const [serviceJson, orderJson] = await Promise.all([
        apiRequest('/services'), apiRequest('/service-orders'),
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

  const validateAuth = () => {
    const errors = []
    const username = authForm.username.trim()

    if (username.length < 3) errors.push('Username minimal 3 karakter.')
    if (username.length > 30) errors.push('Username maksimal 30 karakter.')
    if (!/^[-a-zA-Z0-9_]+$/.test(username)) errors.push('Username hanya boleh huruf, angka, garis bawah, atau tanda hubung.')

    if (authMode === 'register') {
      if (authForm.password.length < 8) errors.push('Password minimal 8 karakter.')
      if (authForm.password.length > 72) errors.push('Password maksimal 72 karakter.')
      if (!/[A-Z]/.test(authForm.password) || !/[a-z]/.test(authForm.password) || !/[0-9]/.test(authForm.password)) {
        errors.push('Password register harus memuat huruf besar, huruf kecil, dan angka.')
      }
      if (authForm.confirmPassword !== authForm.password) errors.push('Konfirmasi password tidak sama.')
    } else if (!authForm.password) {
      errors.push('Password wajib diisi.')
    }

    return errors
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    setError('')

    const errors = validateAuth()
    if (errors.length > 0) {
      setValidationErrors(errors)
      return
    }
    setValidationErrors([])

    try {
      if (authMode === 'register') {
        await apiRequest('/auth/register', {
          method: 'POST', body: JSON.stringify({ username: authForm.username.trim(), password: authForm.password }),
        })
        setAuthMode('login')
        setAuthForm({ username: authForm.username.trim(), password: '', confirmPassword: '' })
        setError('Registrasi berhasil. Silakan login.')
        return
      }

      const data = await apiRequest('/auth/login', {
        method: 'POST', body: JSON.stringify({ username: authForm.username.trim(), password: authForm.password }),
      })
      const user = readToken(data.token)
      localStorage.setItem('token', data.token)
      setToken(data.token)
      setCurrentUser(user)
      setAuthForm({ username: '', password: '', confirmPassword: '' })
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
    setValidationErrors([])
  }

  const openOrderForm = (item = null) => {
    setEditingType('order')
    setEditingItem(item ? {
      ...item,
      jenisServis: item.jenisServis?._id || item.jenisServis || '',
      detailKendaraan: item.detailKendaraan
        ? { ...item.detailKendaraan }
        : { merk: '', tipe: '', tahun: '' },
    } : {
      platNomor: '', namaPelanggan: '', jenisServis: '', biaya: '', status: 'antre',
      detailKendaraan: { merk: '', tipe: '', tahun: '' },
    })
    setValidationErrors([])
  }

  const updateNestedField = (parentKey, field, value) => {
    setEditingItem((current) => ({
      ...current,
      [parentKey]: { ...current[parentKey], [field]: value },
    }))
  }

  const validateItem = () => {
    const errors = []
    if (!editingItem) return ['Form belum tersedia.']

    if (editingType === 'service') {
      if (!editingItem.nama?.trim()) errors.push('Nama servis wajib diisi.')
      if (!editingItem.deskripsi?.trim()) errors.push('Deskripsi wajib diisi.')
      if (editingItem.hargaDasar === '' || Number.isNaN(Number(editingItem.hargaDasar)) || Number(editingItem.hargaDasar) < 0) {
        errors.push('Harga dasar harus berupa angka tidak negatif.')
      }
    } else {
      if (!editingItem.platNomor?.trim()) errors.push('Plat nomor wajib diisi.')
      if (!editingItem.namaPelanggan?.trim()) errors.push('Nama pelanggan wajib diisi.')
      if (!editingItem.jenisServis) errors.push('Jenis servis wajib dipilih.')
      if (editingItem.biaya === '' || Number.isNaN(Number(editingItem.biaya)) || Number(editingItem.biaya) < 0) {
        errors.push('Biaya harus berupa angka tidak negatif.')
      }
      if (!editingItem.detailKendaraan.merk?.trim()) errors.push('Merk kendaraan wajib diisi.')
      if (!editingItem.detailKendaraan.tipe?.trim()) errors.push('Tipe kendaraan wajib diisi.')
      const tahun = Number(editingItem.detailKendaraan.tahun)
      const tahunSekarang = new Date().getFullYear()
      if (!editingItem.detailKendaraan.tahun || tahun < 1886 || tahun > tahunSekarang + 1) {
        errors.push(`Tahun kendaraan harus antara 1886 sampai ${tahunSekarang + 1}.`)
      }
    }
    return errors
  }

  const saveItem = async (event) => {
    event.preventDefault()
    setError('')

    const errors = validateItem()
    if (errors.length > 0) {
      setValidationErrors(errors)
      return
    }
    setValidationErrors([])

    try {
      if (editingType === 'service') {
        const body = {
          nama: editingItem.nama.trim(), deskripsi: editingItem.deskripsi.trim(),
          hargaDasar: Number(editingItem.hargaDasar),
        }
        const id = editingItem._id
        await apiRequest(id ? `/services/${id}` : '/services', {
          method: id ? 'PUT' : 'POST', body: JSON.stringify(body),
        })
      } else {
        const body = {
          platNomor: editingItem.platNomor.trim(),
          namaPelanggan: editingItem.namaPelanggan.trim(),
          jenisServis: editingItem.jenisServis,
          biaya: Number(editingItem.biaya),
          status: editingItem.status,
          detailKendaraan: {
            merk: editingItem.detailKendaraan.merk.trim(),
            tipe: editingItem.detailKendaraan.tipe.trim(),
            tahun: Number(editingItem.detailKendaraan.tahun),
          },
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
      await apiRequest(type === 'service' ? `/services/${item._id}` : `/service-orders/${item._id}`, { method: 'DELETE' })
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
          {validationErrors.length > 0 && <div className="error-banner"><strong>Periksa formulir:</strong><ul>{validationErrors.map((message) => <li key={message}>{message}</li>)}</ul></div>}
          <form onSubmit={submitAuth} noValidate>
            <label className="field"><span>Username</span><input value={authForm.username} onChange={(event) => setAuthForm((current) => ({ ...current, username: event.target.value }))} required maxLength={30} /></label>
            <label className="field"><span>Password</span><input type="password" value={authForm.password} onChange={(event) => setAuthForm((current) => ({ ...current, password: event.target.value }))} required maxLength={72} /></label>
            {authMode === 'register' && <label className="field"><span>Konfirmasi Password</span><input type="password" value={authForm.confirmPassword} onChange={(event) => setAuthForm((current) => ({ ...current, confirmPassword: event.target.value }))} required maxLength={72} /></label>}
            <button className="primary-button wide-button" type="submit">{authMode === 'login' ? 'Login' : 'Daftar'}</button>
          </form>
          <button className="text-button" type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); setValidationErrors([]); setAuthForm({ username: '', password: '', confirmPassword: '' }) }}>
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
        <div><p className="eyebrow">Dashboard Bengkel</p><h1>Data Service Kendaraan</h1><p className="user-info">Masuk sebagai <strong>{currentUser?.username}</strong> ({currentUser?.role})</p></div>
        <div className="header-actions"><button className="refresh-button" type="button" onClick={loadData} disabled={loading}>{loading ? 'Memuat...' : 'Muat ulang'}</button><button className="danger-outline-button" type="button" onClick={logout}>Keluar</button></div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <section className="stats-grid"><article className="stat-card"><span>Jenis servis</span><strong>{services.length}</strong></article><article className="stat-card"><span>Total pesanan</span><strong>{orders.length}</strong></article><article className="stat-card"><span>Dalam antrean</span><strong>{statusCount('antre')}</strong></article><article className="stat-card"><span>Selesai</span><strong>{statusCount('selesai')}</strong></article></section>

      <div className="toolbar"><nav className="tabs"><button type="button" className={activeTab === 'services' ? 'active' : ''} onClick={() => setActiveTab('services')}>Jenis Servis</button><button type="button" className={activeTab === 'orders' ? 'active' : ''} onClick={() => setActiveTab('orders')}>Pesanan Servis</button></nav>{isAdmin && <button className="primary-button" type="button" onClick={() => activeTab === 'services' ? openServiceForm() : openOrderForm()}>+ Tambah {activeTab === 'services' ? 'Servis' : 'Pesanan'}</button>}</div>

      <section className="data-card">
        {loading ? <div className="state-message">Memuat data dari API...</div> : activeTab === 'services' ? (
          <div className="table-wrapper"><table><thead><tr><th>Nama Servis</th><th>Deskripsi</th><th className="align-right">Harga Dasar</th>{isAdmin && <th className="align-right">Aksi</th>}</tr></thead><tbody>{services.map((service) => <tr key={service._id}><td><strong>{service.nama}</strong></td><td>{service.deskripsi}</td><td className="align-right">{formatRupiah(service.hargaDasar)}</td>{isAdmin && <td className="align-right"><button className="small-button" type="button" onClick={() => openServiceForm(service)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('service', service)}>Hapus</button></td>}</tr>)}</tbody></table>{services.length === 0 && <div className="state-message">Belum ada data servis.</div>}</div>
        ) : (
          <div className="table-wrapper"><table><thead><tr><th>Plat Nomor</th><th>Pelanggan</th><th>Kendaraan</th><th>Servis</th><th>Status</th><th className="align-right">Biaya</th>{isAdmin && <th className="align-right">Aksi</th>}</tr></thead><tbody>{orders.map((order) => <tr key={order._id}><td><strong>{order.platNomor}</strong></td><td>{order.namaPelanggan}</td><td>{order.detailKendaraan?.merk} {order.detailKendaraan?.tipe}</td><td>{order.jenisServis?.nama || '-'}</td><td><span className={`status status-${order.status}`}>{order.status}</span></td><td className="align-right">{formatRupiah(order.biaya)}</td>{isAdmin && <td className="align-right"><button className="small-button" type="button" onClick={() => openOrderForm(order)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('order', order)}>Hapus</button></td>}</tr>)}</tbody></table>{orders.length === 0 && <div className="state-message">Belum ada data pesanan.</div>}</div>
        )}
      </section>

      {editingType && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingType(null) }}><section className="modal-card"><h2>{editingItem._id ? 'Edit' : 'Tambah'} {editingType === 'service' ? 'Jenis Servis' : 'Pesanan Servis'}</h2>{validationErrors.length > 0 && <div className="error-banner"><strong>Periksa formulir:</strong><ul>{validationErrors.map((message) => <li key={message}>{message}</li>)}</ul></div>}<form onSubmit={saveItem} noValidate>
        {editingType === 'service' ? <><label className="field"><span>Nama Servis</span><input value={editingItem.nama} onChange={(event) => setEditingItem((current) => ({ ...current, nama: event.target.value }))} /></label><label className="field"><span>Deskripsi</span><input value={editingItem.deskripsi} onChange={(event) => setEditingItem((current) => ({ ...current, deskripsi: event.target.value }))} /></label><label className="field"><span>Harga Dasar</span><input type="number" min="0" value={editingItem.hargaDasar} onChange={(event) => setEditingItem((current) => ({ ...current, hargaDasar: event.target.value }))} /></label></> : <>
          <label className="field"><span>Plat Nomor</span><input value={editingItem.platNomor} onChange={(event) => setEditingItem((current) => ({ ...current, platNomor: event.target.value }))} /></label><label className="field"><span>Nama Pelanggan</span><input value={editingItem.namaPelanggan} onChange={(event) => setEditingItem((current) => ({ ...current, namaPelanggan: event.target.value }))} /></label>
          <div className="form-grid"><label className="field"><span>Merk</span><input value={editingItem.detailKendaraan.merk} onChange={(event) => updateNestedField('detailKendaraan', 'merk', event.target.value)} /></label><label className="field"><span>Tipe</span><input value={editingItem.detailKendaraan.tipe} onChange={(event) => updateNestedField('detailKendaraan', 'tipe', event.target.value)} /></label><label className="field"><span>Tahun</span><input type="number" value={editingItem.detailKendaraan.tahun} onChange={(event) => updateNestedField('detailKendaraan', 'tahun', event.target.value)} /></label></div>
          <label className="field"><span>Jenis Servis</span><select value={editingItem.jenisServis} onChange={(event) => setEditingItem((current) => ({ ...current, jenisServis: event.target.value }))}><option value="">Pilih servis</option>{services.map((service) => <option key={service._id} value={service._id}>{service.nama}</option>)}</select></label><label className="field"><span>Biaya</span><input type="number" min="0" value={editingItem.biaya} onChange={(event) => setEditingItem((current) => ({ ...current, biaya: event.target.value }))} /></label><label className="field"><span>Status</span><select value={editingItem.status} onChange={(event) => setEditingItem((current) => ({ ...current, status: event.target.value }))}><option value="antre">Antre</option><option value="dikerjakan">Dikerjakan</option><option value="selesai">Selesai</option></select></label>
        </>}
        <div className="modal-actions"><button className="refresh-button" type="button" onClick={() => setEditingType(null)}>Batal</button><button className="primary-button" type="submit">Simpan</button></div>
      </form></section></div>}
    </main>
  )
}

export default App

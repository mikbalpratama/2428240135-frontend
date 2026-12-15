import { useEffect, useState } from 'react'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value))
}

function todayDateValue() {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${today.getFullYear()}-${month}-${day}`
}

function statusLabel(status) {
  if (status === 'menunggu-konfirmasi') return 'Menunggu konfirmasi'
  if (status === 'ditolak') return 'Ditolak'
  if (status === 'antre') return 'Antre'
  if (status === 'dikerjakan') return 'Dikerjakan'
  if (status === 'selesai') return 'Selesai'
  return status
}

function readToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(window.atob(payload))
  } catch {
    return null
  }
}

function WorkshopLogo() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path d="M5 14.5 16 7l11 7.5V26H5V14.5Z" />
        <path d="M10 26v-7h12v7M13 19l1.3-3h3.4l1.3 3" />
        <path d="M10 22h1m10 0h1" />
      </svg>
    </span>
  )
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
  const [queueSummary, setQueueSummary] = useState({ antre: 0, dikerjakan: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [validationErrors, setValidationErrors] = useState([])
  const [editingType, setEditingType] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const [bookingOpen, setBookingOpen] = useState(false)
  const [bookingForm, setBookingForm] = useState({
    namaPelanggan: '', nomorTelepon: '', platNomor: '', jenisServis: '',
    tanggalBooking: '', detailKendaraan: { merk: '', tipe: '', tahun: '' },
  })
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
      const [serviceJson, orderJson, queueJson] = await Promise.all([
        apiRequest('/services'),
        apiRequest('/service-orders'),
        apiRequest('/service-orders/queue-summary'),
      ])
      setServices(serviceJson.data || [])
      setOrders(orderJson.data || [])
      setQueueSummary(queueJson.data || { antre: 0, dikerjakan: 0 })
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
    setNotice('')
    setQueueSummary({ antre: 0, dikerjakan: 0 })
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

  const openBookingForm = (service) => {
    setBookingForm({
      namaPelanggan: '', nomorTelepon: '', platNomor: '',
      jenisServis: service?._id || '', tanggalBooking: '',
      detailKendaraan: { merk: '', tipe: '', tahun: '' },
    })
    setBookingOpen(true)
    setValidationErrors([])
    setError('')
    setNotice('')
  }

  const updateBookingVehicle = (field, value) => {
    setBookingForm((current) => ({
      ...current,
      detailKendaraan: { ...current.detailKendaraan, [field]: value },
    }))
  }

  const submitBooking = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')

    const errors = []
    if (!bookingForm.namaPelanggan.trim()) errors.push('Nama pelanggan wajib diisi.')
    if (!bookingForm.nomorTelepon.trim()) errors.push('Nomor telepon wajib diisi.')
    if (!bookingForm.platNomor.trim()) errors.push('Plat nomor wajib diisi.')
    if (!bookingForm.jenisServis) errors.push('Jenis servis wajib dipilih.')
    if (!bookingForm.detailKendaraan.merk.trim()) errors.push('Merk kendaraan wajib diisi.')
    if (!bookingForm.detailKendaraan.tipe.trim()) errors.push('Tipe kendaraan wajib diisi.')
    const year = Number(bookingForm.detailKendaraan.tahun)
    if (!bookingForm.detailKendaraan.tahun || year < 1886 || year > new Date().getFullYear() + 1) {
      errors.push(`Tahun kendaraan harus antara 1886 sampai ${new Date().getFullYear() + 1}.`)
    }
    if (!bookingForm.tanggalBooking) errors.push('Tanggal booking wajib dipilih.')
    if (errors.length > 0) {
      setValidationErrors(errors)
      return
    }
    setValidationErrors([])

    try {
      await apiRequest('/service-orders/booking', {
        method: 'POST',
        body: JSON.stringify({
          ...bookingForm,
          platNomor: bookingForm.platNomor.trim(),
          namaPelanggan: bookingForm.namaPelanggan.trim(),
          nomorTelepon: bookingForm.nomorTelepon.trim(),
          detailKendaraan: {
            merk: bookingForm.detailKendaraan.merk.trim(),
            tipe: bookingForm.detailKendaraan.tipe.trim(),
            tahun: Number(bookingForm.detailKendaraan.tahun),
          },
        }),
      })
      setBookingOpen(false)
      setActiveTab('orders')
      setNotice('Pengajuan booking terkirim. Booking menunggu konfirmasi admin.')
      await loadData()
      setNotice('Pengajuan booking terkirim. Booking menunggu konfirmasi admin.')
    } catch (err) {
      setError(err.message)
    }
  }

  const confirmBooking = async (order) => {
    if (!window.confirm(`Terima booking dari ${order.namaPelanggan}?`)) return
    setError('')
    setNotice('')
    try {
      await apiRequest(`/service-orders/${order._id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'antre' }),
      })
      await loadData()
      setNotice('Booking diterima dan masuk ke antrean servis.')
    } catch (err) {
      setError(err.message)
    }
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
          <div className="brand-lockup auth-brand">
            <WorkshopLogo />
            <span className="brand-copy"><strong>BENGKEL MOTOR</strong><small>SERVICE &amp; SPAREPART</small></span>
          </div>
          <p className="eyebrow">PANEL OPERASIONAL</p>
          <h1>{authMode === 'login' ? 'Selamat datang kembali' : 'Buat akun bengkel'}</h1>
          <p className="auth-description">{authMode === 'login' ? 'Masuk untuk melihat informasi layanan dan pesanan bengkel.' : 'Daftarkan akun untuk mulai menggunakan sistem bengkel.'}</p>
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
  const pendingCount = statusCount('menunggu-konfirmasi')

  return (
    <main className="app-shell">
      <header className="dashboard-header">
        <div className="brand-lockup">
          <WorkshopLogo />
          <span className="brand-copy"><strong>BENGKEL MOTOR</strong><small>SERVICE &amp; SPAREPART</small></span>
        </div>
        <div className="header-actions"><span className="user-chip"><span className="user-dot" />{currentUser?.username} <span className="user-role">{currentUser?.role}</span></span><button className="refresh-button" type="button" onClick={loadData} disabled={loading}>{loading ? 'Memuat...' : '↻ Muat ulang'}</button><button className="danger-outline-button" type="button" onClick={logout}>Keluar</button></div>
      </header>

      <section className="dashboard-hero">
        <div className="hero-copy"><p className="eyebrow">{isAdmin ? 'PANEL OPERASIONAL' : 'LAYANAN BENGKEL'}</p><h1>{isAdmin ? 'Data Service Kendaraan' : 'Servis motor, lebih praktis'}</h1><p>{isAdmin ? 'Kelola layanan dan pantau pesanan bengkel dalam satu tempat.' : 'Lihat layanan, harga, dan status booking Anda.'}</p></div>
        <div className="hero-stamp"><WorkshopLogo /><span>SIAP<br />MELAYANI</span></div>
        <span className="hero-watermark">GARASI</span>
      </section>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      <section className="overview-heading"><div><p className="eyebrow">{isAdmin ? 'RINGKASAN' : 'KATALOG & BOOKING'}</p><h2>{isAdmin ? 'Aktivitas bengkel' : 'Layanan dan booking Anda'}</h2></div><span className="overview-note"><span className="user-dot" />Data terkini</span></section>
      <section className="stats-grid">
        <article className="stat-card stat-services"><span className="stat-icon">⚙</span><span className="stat-label">Jenis servis</span><strong>{services.length}</strong><small>Layanan tersedia</small></article>
        {isAdmin ? <>
          <article className="stat-card stat-orders"><span className="stat-icon">▤</span><span className="stat-label">Total pesanan</span><strong>{orders.length}</strong><small>Pesanan tercatat</small></article>
          <article className="stat-card stat-queue"><span className="stat-icon">◷</span><span className="stat-label">Dalam antrean</span><strong>{statusCount('antre')}</strong><small>Menunggu giliran</small></article>
          <article className="stat-card stat-working"><span className="stat-icon">⚒</span><span className="stat-label">Sedang dikerjakan</span><strong>{statusCount('dikerjakan')}</strong><small>Kendaraan di area servis</small></article>
          <article className="stat-card stat-done"><span className="stat-icon">✓</span><span className="stat-label">Selesai</span><strong>{statusCount('selesai')}</strong><small>Servis rampung</small></article>
        </> : <>
          <article className="stat-card stat-orders"><span className="stat-icon">▤</span><span className="stat-label">Booking saya</span><strong>{orders.length}</strong><small>Total pengajuan</small></article>
          <article className="stat-card stat-queue"><span className="stat-icon">◷</span><span className="stat-label">Menunggu konfirmasi</span><strong>{pendingCount}</strong><small>Segera ditinjau admin</small></article>
          <article className="stat-card stat-done"><span className="stat-icon">✓</span><span className="stat-label">Disetujui</span><strong>{orders.filter((order) => ['antre', 'dikerjakan', 'selesai'].includes(order.status)).length}</strong><small>Booking dikonfirmasi</small></article>
        </>}
      </section>
      {!isAdmin && <section className="queue-overview" aria-labelledby="queue-overview-title">
        <div className="queue-heading"><div><p className="eyebrow">ANTREAN SAAT INI</p><h2 id="queue-overview-title">Situasi bengkel</h2></div><p>Jumlah saja, tanpa detail pelanggan lain.</p></div>
        <div className="queue-cards">
          <article className="queue-card queue-active"><span className="queue-icon">⚙</span><div><strong>{queueSummary.dikerjakan}</strong><span>Sedang dikerjakan</span></div></article>
          <article className="queue-card queue-waiting"><span className="queue-icon">◷</span><div><strong>{queueSummary.antre}</strong><span>Menunggu antrean</span></div></article>
        </div>
        <p className="queue-caption">Jumlah mencakup pesanan yang sudah dikonfirmasi admin.</p>
      </section>}

      <section className="workshop-section">
      <div className="section-heading"><div><p className="eyebrow">{isAdmin ? 'MANAJEMEN BENGKEL' : 'INFORMASI BENGKEL'}</p><h2>{isAdmin ? 'Data operasional' : activeTab === 'services' ? 'Pilih layanan servis' : 'Status booking Anda'}</h2></div><span className="section-tag"><span className="section-indicator" /> TERHUBUNG</span></div>
      <div className="toolbar"><nav className="tabs"><button type="button" className={activeTab === 'services' ? 'active' : ''} onClick={() => setActiveTab('services')}>{isAdmin ? 'Jenis Servis' : 'Layanan & Harga'}</button><button type="button" className={activeTab === 'orders' ? 'active' : ''} onClick={() => setActiveTab('orders')}>{isAdmin ? 'Pesanan Servis' : 'Booking Saya'}</button></nav>{isAdmin && <button className="primary-button" type="button" onClick={() => activeTab === 'services' ? openServiceForm() : openOrderForm()}>+ Tambah {activeTab === 'services' ? 'Servis' : 'Pesanan'}</button>}</div>

      <section className="data-card">
        {loading ? <div className="state-message">Memuat data dari API...</div> : activeTab === 'services' ? (
          <div className="table-wrapper"><table><thead><tr><th>Nama Servis</th><th>Deskripsi</th><th className="align-right">{isAdmin ? 'Harga Dasar' : 'Harga'}</th><th className="align-right">Aksi</th></tr></thead><tbody>{services.map((service) => <tr key={service._id}><td><strong>{service.nama}</strong></td><td>{service.deskripsi}</td><td className="align-right">{formatRupiah(service.hargaDasar)}</td><td className="align-right">{isAdmin ? <><button className="small-button" type="button" onClick={() => openServiceForm(service)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('service', service)}>Hapus</button></> : <button className="small-button booking-button" type="button" onClick={() => openBookingForm(service)}>Booking</button>}</td></tr>)}</tbody></table>{services.length === 0 && <div className="state-message">Belum ada data servis.</div>}</div>
        ) : (
          <div className="table-wrapper"><table><thead><tr><th>Plat Nomor</th><th>{isAdmin ? 'Pelanggan' : 'Tanggal booking'}</th>{isAdmin && <th>Telepon</th>}<th>Kendaraan</th><th>Servis</th><th>Status</th><th className="align-right">Biaya</th>{isAdmin && <th className="align-right">Aksi</th>}</tr></thead><tbody>{orders.map((order) => <tr key={order._id}><td><strong>{order.platNomor}</strong></td><td>{isAdmin ? <>{order.namaPelanggan}<small className="cell-subtitle">{formatDate(order.tanggalBooking)}</small></> : formatDate(order.tanggalBooking)}</td>{isAdmin && <td>{order.nomorTelepon || '-'}</td>}<td>{order.detailKendaraan?.merk} {order.detailKendaraan?.tipe}</td><td>{order.jenisServis?.nama || '-'}</td><td><span className={`status status-${order.status}`}>{statusLabel(order.status)}</span></td><td className="align-right">{formatRupiah(order.biaya)}</td>{isAdmin && <td className="align-right action-cell">{order.status === 'menunggu-konfirmasi' && <><button className="small-button confirm-booking-button" type="button" onClick={() => confirmBooking(order)}>Terima</button>{' '}</>}<button className="small-button" type="button" onClick={() => openOrderForm(order)}>Edit</button>{' '}<button className="delete-button" type="button" onClick={() => deleteItem('order', order)}>Hapus</button></td>}</tr>)}</tbody></table>{orders.length === 0 && <div className="state-message">{isAdmin ? 'Belum ada data pesanan.' : 'Belum ada booking. Pilih layanan untuk mulai mengajukan booking.'}</div>}</div>
        )}
      </section>
      </section>

      {bookingOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setBookingOpen(false) }}><section className="modal-card"><p className="eyebrow">BOOKING SERVIS</p><h2>Ajukan booking</h2><p className="booking-hint">Pilih layanan dan isi informasi kendaraan. Booking akan dikonfirmasi admin sebelum masuk antrean.</p>{validationErrors.length > 0 && <div className="error-banner"><strong>Periksa formulir:</strong><ul>{validationErrors.map((message) => <li key={message}>{message}</li>)}</ul></div>}<form onSubmit={submitBooking} noValidate>
        <label className="field"><span>Jenis Servis</span><select value={bookingForm.jenisServis} onChange={(event) => setBookingForm((current) => ({ ...current, jenisServis: event.target.value }))}><option value="">Pilih servis</option>{services.map((service) => <option key={service._id} value={service._id}>{service.nama} — {formatRupiah(service.hargaDasar)}</option>)}</select></label>
        <div className="form-grid booking-contact-grid"><label className="field"><span>Nama</span><input value={bookingForm.namaPelanggan} onChange={(event) => setBookingForm((current) => ({ ...current, namaPelanggan: event.target.value }))} autoComplete="name" /></label><label className="field"><span>Nomor Telepon</span><input type="tel" value={bookingForm.nomorTelepon} onChange={(event) => setBookingForm((current) => ({ ...current, nomorTelepon: event.target.value }))} autoComplete="tel" /></label></div>
        <label className="field"><span>Plat Nomor</span><input value={bookingForm.platNomor} onChange={(event) => setBookingForm((current) => ({ ...current, platNomor: event.target.value }))} placeholder="Contoh: B 1234 XYZ" /></label>
        <div className="form-grid"><label className="field"><span>Merk Kendaraan</span><input value={bookingForm.detailKendaraan.merk} onChange={(event) => updateBookingVehicle('merk', event.target.value)} /></label><label className="field"><span>Tipe Kendaraan</span><input value={bookingForm.detailKendaraan.tipe} onChange={(event) => updateBookingVehicle('tipe', event.target.value)} /></label><label className="field"><span>Tahun</span><input type="number" min="1886" max={new Date().getFullYear() + 1} value={bookingForm.detailKendaraan.tahun} onChange={(event) => updateBookingVehicle('tahun', event.target.value)} /></label></div>
        <label className="field"><span>Tanggal yang diinginkan</span><input type="date" min={todayDateValue()} value={bookingForm.tanggalBooking} onChange={(event) => setBookingForm((current) => ({ ...current, tanggalBooking: event.target.value }))} /></label>
        <div className="modal-actions"><button className="refresh-button" type="button" onClick={() => setBookingOpen(false)}>Batal</button><button className="primary-button" type="submit">Kirim pengajuan</button></div>
      </form></section></div>}

      {editingType && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingType(null) }}><section className="modal-card"><h2>{editingItem._id ? 'Edit' : 'Tambah'} {editingType === 'service' ? 'Jenis Servis' : 'Pesanan Servis'}</h2>{validationErrors.length > 0 && <div className="error-banner"><strong>Periksa formulir:</strong><ul>{validationErrors.map((message) => <li key={message}>{message}</li>)}</ul></div>}<form onSubmit={saveItem} noValidate>
        {editingType === 'service' ? <><label className="field"><span>Nama Servis</span><input value={editingItem.nama} onChange={(event) => setEditingItem((current) => ({ ...current, nama: event.target.value }))} /></label><label className="field"><span>Deskripsi</span><input value={editingItem.deskripsi} onChange={(event) => setEditingItem((current) => ({ ...current, deskripsi: event.target.value }))} /></label><label className="field"><span>Harga Dasar</span><input type="number" min="0" value={editingItem.hargaDasar} onChange={(event) => setEditingItem((current) => ({ ...current, hargaDasar: event.target.value }))} /></label></> : <>
          <label className="field"><span>Plat Nomor</span><input value={editingItem.platNomor} onChange={(event) => setEditingItem((current) => ({ ...current, platNomor: event.target.value }))} /></label><label className="field"><span>Nama Pelanggan</span><input value={editingItem.namaPelanggan} onChange={(event) => setEditingItem((current) => ({ ...current, namaPelanggan: event.target.value }))} /></label>
          <div className="form-grid"><label className="field"><span>Merk</span><input value={editingItem.detailKendaraan.merk} onChange={(event) => updateNestedField('detailKendaraan', 'merk', event.target.value)} /></label><label className="field"><span>Tipe</span><input value={editingItem.detailKendaraan.tipe} onChange={(event) => updateNestedField('detailKendaraan', 'tipe', event.target.value)} /></label><label className="field"><span>Tahun</span><input type="number" value={editingItem.detailKendaraan.tahun} onChange={(event) => updateNestedField('detailKendaraan', 'tahun', event.target.value)} /></label></div>
          <label className="field"><span>Jenis Servis</span><select value={editingItem.jenisServis} onChange={(event) => setEditingItem((current) => ({ ...current, jenisServis: event.target.value }))}><option value="">Pilih servis</option>{services.map((service) => <option key={service._id} value={service._id}>{service.nama}</option>)}</select></label><label className="field"><span>Biaya</span><input type="number" min="0" value={editingItem.biaya} onChange={(event) => setEditingItem((current) => ({ ...current, biaya: event.target.value }))} /></label><label className="field"><span>Status</span><select value={editingItem.status} onChange={(event) => setEditingItem((current) => ({ ...current, status: event.target.value }))}><option value="menunggu-konfirmasi">Menunggu konfirmasi</option><option value="ditolak">Ditolak</option><option value="antre">Antre</option><option value="dikerjakan">Dikerjakan</option><option value="selesai">Selesai</option></select></label>
        </>}
        <div className="modal-actions"><button className="refresh-button" type="button" onClick={() => setEditingType(null)}>Batal</button><button className="primary-button" type="submit">Simpan</button></div>
      </form></section></div>}
    </main>
  )
}

export default App

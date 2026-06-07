import React, { useState, useMemo } from 'react'
import { 
  Scan, 
  ShoppingBag, 
  Archive, 
  Plus, 
  Minus, 
  Search, 
  Check, 
  AlertTriangle, 
  RefreshCw, 
  X, 
  Trash2, 
  Layers, 
  Calendar, 
  AlertCircle,
  Home,
  ChevronDown,
  ChevronUp
} from 'lucide-react'

// PWA Boilerplate Manifest (ditempatkan di public/manifest.json pada PWA sungguhan):
/*
{
  "short_name": "WarungIbu",
  "name": "Warung Ibu App (PWA)",
  "icons": [
    {
      "src": "favicon.ico",
      "sizes": "64x64 32x32 24x24 16x16",
      "type": "image/x-icon"
    },
    {
      "src": "logo192.png",
      "type": "image/png",
      "sizes": "192x192"
    },
    {
      "src": "logo512.png",
      "type": "image/png",
      "sizes": "512x512"
    }
  ],
  "start_url": ".",
  "display": "standalone",
  "theme_color": "#000000",
  "background_color": "#ffffff",
  "orientation": "portrait"
}
*/

export default function App() {
  // --- MOCK DATA ---
  const [products, setProducts] = useState([
    { id: 'p1', barcode: '8999906101234', product_name: 'Indomie Goreng', min_stock_alert: 10, selling_price: 3500, is_active: true },
    { id: 'p2', barcode: '8999906101235', product_name: 'Susu UHT Cokelat', min_stock_alert: 5, selling_price: 6000, is_active: true },
    { id: 'p3', barcode: '8999906101236', product_name: 'Roti Tawar', min_stock_alert: 3, selling_price: 15000, is_active: true },
    { id: 'p4', barcode: '', product_name: 'Telur Curah (kg)', min_stock_alert: 5, selling_price: 28000, is_active: true },
    { id: 'p5', barcode: '8999906101238', product_name: 'Kopi Kemasan', min_stock_alert: 15, selling_price: 1500, is_active: false }, // Diarsipkan
  ])

  const [batches, setBatches] = useState([
    // Indomie Goreng (p1)
    { id: 'b1', product_id: 'p1', batch_stock_quantity: 12, expired_date: '2026-12-31' }, // Safe
    { id: 'b2', product_id: 'p1', batch_stock_quantity: 0, expired_date: '2026-05-15' },  // Expired (Kritis)
    
    // Susu UHT Cokelat (p2)
    { id: 'b3', product_id: 'p2', batch_stock_quantity: 4, expired_date: '2026-06-25' },  // Expiring soon (Kuning)
    { id: 'b4', product_id: 'p2', batch_stock_quantity: 1, expired_date: '2026-08-15' },  // Safe
    
    // Roti Tawar (p3)
    { id: 'b5', product_id: 'p3', batch_stock_quantity: 2, expired_date: '2026-06-05' },  // Expired (Kritis)
    
    // Telur Curah (p4)
    { id: 'b6', product_id: 'p4', batch_stock_quantity: 0, expired_date: null },          // Out of stock (Kritis)
    
    // Kopi Kemasan (p5) - Archived product
    { id: 'b7', product_id: 'p5', batch_stock_quantity: 20, expired_date: '2027-01-01' }
  ])

  // --- STATE TRANSAKSI / KASIR ---
  const [cart, setCart] = useState([])
  const [cashReceived, setCashReceived] = useState(0)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [lastTransaction, setLastTransaction] = useState(null)

  // --- STATE NAVIGASI ---
  // Halaman: 'menu' | 'kasir' | 'stok' | 'scanner'
  const [currentView, setCurrentView] = useState('menu')
  const [expandedProductId, setExpandedProductId] = useState(null)

  // --- STATE FORMS & UI PENDUKUNG ---
  const [showAddProductModal, setShowAddProductModal] = useState(false)
  const [newProductName, setNewProductName] = useState('')
  const [newProductBarcode, setNewProductBarcode] = useState('')
  const [newProductMinStock, setNewProductMinStock] = useState(5)
  const [newProductPrice, setNewProductPrice] = useState('')
  
  // Custom Keypad Input State
  const [keypadTarget, setKeypadTarget] = useState(null) // 'price' | 'cash' | null
  const [keypadValue, setKeypadValue] = useState('')

  // State Scanner (Kamera) Simulation
  const [scannerCameraError, setScannerCameraError] = useState(false)
  const [manualSearchQuery, setManualSearchQuery] = useState('')
  const [kasirSearchQuery, setKasirSearchQuery] = useState('')
  const [scanMessage, setScanMessage] = useState('')

  // --- LOGIKA AGREGASI STOK & STATUS WARNA (TRAFFIC LIGHT) ---
  const todayStr = '2026-06-07' // Fixed Date based on system time

  const getProductStockAndStatus = (productId) => {
    const product = products.find(p => p.id === productId)
    if (!product) return { totalStock: 0, status: 'green', messages: [] }

    const productBatches = batches.filter(b => b.product_id === productId)
    const totalStock = productBatches.reduce((acc, b) => acc + b.batch_stock_quantity, 0)
    
    let isExpired = false
    let isNearExpired = false
    let messages = []

    productBatches.forEach(b => {
      if (b.batch_stock_quantity > 0 && b.expired_date) {
        const diffTime = new Date(b.expired_date) - new Date(todayStr)
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        
        if (diffDays <= 0) {
          isExpired = true
          messages.push(`Batch Expired (${b.expired_date})`)
        } else if (diffDays <= 30) {
          isNearExpired = true
          messages.push(`Hampir Expired (${diffDays} hari lagi)`)
        }
      }
    })

    if (totalStock === 0) {
      isExpired = true
      messages.push('Stok Habis')
    }

    let status = 'green' // Aman
    if (isExpired) {
      status = 'red' // Kritis (Stok habis/Expired)
    } else if (totalStock < product.min_stock_alert || isNearExpired) {
      status = 'yellow' // Warning (Stok tipis/Hampir expired)
    }

    return { totalStock, status, messages }
  }

  // Menghitung Alert Summary untuk Dashboard
  const alertSummary = useMemo(() => {
    let redCount = 0
    let yellowCount = 0

    products.forEach(p => {
      if (p.is_active) {
        const { status } = getProductStockAndStatus(p.id)
        if (status === 'red') redCount++
        if (status === 'yellow') yellowCount++
      }
    })

    return { redCount, yellowCount }
  }, [products, batches])

  // --- FUNGSI UPDATE STOK (BATCH) ---
  const handleUpdateBatchStock = (batchId, amount) => {
    setBatches(prev => prev.map(b => {
      if (b.id === batchId) {
        const newQty = Math.max(0, b.batch_stock_quantity + amount)
        triggerHaptic()
        return { ...b, batch_stock_quantity: newQty }
      }
      return b
    }))
  }

  const handleArchiveProduct = (productId) => {
    setProducts(prev => prev.map(p => {
      if (p.id === productId) {
        triggerHaptic(150)
        return { ...p, is_active: !p.is_active }
      }
      return p
    }))
  }

  // --- AUDIO & HAPTIC FEEDBACK SIMULATORS ---
  const triggerHaptic = (duration = 50) => {
    if (navigator.vibrate) {
      navigator.vibrate(duration)
    }
  }

  const playSound = (type) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)

      if (type === 'success') {
        // Nada ting! (Tinggi, ceria)
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        gain.gain.setValueAtTime(0.1, ctx.currentTime)
        osc.start()
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)
        osc.stop(ctx.currentTime + 0.3)
      } else if (type === 'scan') {
        // Nada bip pendek
        osc.frequency.setValueAtTime(1000, ctx.currentTime)
        gain.gain.setValueAtTime(0.15, ctx.currentTime)
        osc.start()
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1)
        osc.stop(ctx.currentTime + 0.1)
      } else if (type === 'error') {
        // Nada boop rendah
        osc.frequency.setValueAtTime(220, ctx.currentTime)
        gain.gain.setValueAtTime(0.2, ctx.currentTime)
        osc.start()
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4)
        osc.stop(ctx.currentTime + 0.4)
      }
    } catch (e) {
      console.log('Audio Context tidak didukung atau belum berinteraksi', e)
    }
  }

  // --- LOGIKA TRANSAKSI KASIR ---
  const addToCart = (product) => {
    // Cek stok tersedia terlebih dahulu
    const { totalStock } = getProductStockAndStatus(product.id)
    const cartItem = cart.find(item => item.product_id === product.id)
    const currentCartQty = cartItem ? cartItem.quantity : 0

    if (currentCartQty >= totalStock) {
      playSound('error')
      triggerHaptic(200)
      alert(`Stok tidak mencukupi untuk ${product.product_name}! Sisa stok: ${totalStock}`)
      return
    }

    playSound('scan')
    triggerHaptic(50)

    if (cartItem) {
      setCart(prev => prev.map(item => 
        item.product_id === product.id 
          ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * product.selling_price }
          : item
      ))
    } else {
      setCart(prev => [...prev, {
        product_id: product.id,
        product_name: product.product_name,
        quantity: 1,
        selling_price: product.selling_price,
        subtotal: product.selling_price
      }])
    }
  }

  const removeFromCart = (productId) => {
    triggerHaptic(80)
    setCart(prev => prev.filter(item => item.product_id !== productId))
  }

  const updateCartQuantity = (productId, amount) => {
    const product = products.find(p => p.id === productId)
    const { totalStock } = getProductStockAndStatus(productId)
    
    setCart(prev => prev.map(item => {
      if (item.product_id === productId) {
        const newQty = item.quantity + amount
        if (newQty <= 0) return null
        if (newQty > totalStock) {
          playSound('error')
          alert(`Stok tidak mencukupi! Sisa stok: ${totalStock}`)
          return item
        }
        triggerHaptic(50)
        return { ...item, quantity: newQty, subtotal: newQty * item.selling_price }
      }
      return item
    }).filter(Boolean))
  }

  const totalBelanja = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.subtotal, 0)
  }, [cart])

  const handleCheckout = () => {
    if (cart.length === 0) {
      playSound('error')
      return
    }
    if (cashReceived < totalBelanja) {
      playSound('error')
      alert('Uang yang diterima kurang dari total belanja!')
      return
    }

    const kembalian = cashReceived - totalBelanja

    // Kurangi stok di database lokal (batches) secara FIFO
    let updatedBatches = [...batches]
    cart.forEach(cartItem => {
      let qtyToDeduct = cartItem.quantity
      
      // Ambil batch untuk produk ini, urutkan berdasarkan tanggal expired terdekat (FIFO)
      // Batch tanpa expired date diletakkan di akhir
      const prodBatches = updatedBatches
        .filter(b => b.product_id === cartItem.product_id)
        .sort((a, b) => {
          if (!a.expired_date) return 1
          if (!b.expired_date) return -1
          return new Date(a.expired_date) - new Date(b.expired_date)
        })

      prodBatches.forEach(pb => {
        if (qtyToDeduct <= 0) return
        const batchToUpdate = updatedBatches.find(b => b.id === pb.id)
        if (batchToUpdate.batch_stock_quantity >= qtyToDeduct) {
          batchToUpdate.batch_stock_quantity -= qtyToDeduct
          qtyToDeduct = 0
        } else {
          qtyToDeduct -= batchToUpdate.batch_stock_quantity
          batchToUpdate.batch_stock_quantity = 0
        }
      })
    })

    setBatches(updatedBatches)
    setLastTransaction({
      total: totalBelanja,
      bayar: cashReceived,
      kembalian: kembalian,
      items: [...cart]
    })
    
    // Reset Kasir
    setCart([])
    setCashReceived(0)
    playSound('success')
    triggerHaptic(300)
    setShowSuccessModal(true)
  }

  // --- LOGIKA CUSTOM KEYPAD ---
  const handleKeypadPress = (key) => {
    triggerHaptic(40)
    if (key === '⌫') {
      setKeypadValue(prev => prev.slice(0, -1))
    } else if (key === '000') {
      setKeypadValue(prev => prev + '000')
    } else {
      setKeypadValue(prev => prev + key)
    }
  }

  const handleKeypadConfirm = () => {
    triggerHaptic(80)
    const val = parseInt(keypadValue) || 0
    if (keypadTarget === 'price') {
      setNewProductPrice(val)
    } else if (keypadTarget === 'cash') {
      setCashReceived(val)
    }
    setKeypadTarget(null)
    setKeypadValue('')
  }

  // --- LOGIKA TAMBAH BARANG BARU (FASE 2) ---
  const handleAddProduct = () => {
    if (!newProductName) {
      alert('Nama barang tidak boleh kosong!')
      return
    }
    if (!newProductPrice || newProductPrice <= 0) {
      alert('Harga jual harus lebih dari Rp 0!')
      return
    }

    const newProductId = 'p_' + Date.now()
    const newProductObj = {
      id: newProductId,
      barcode: newProductBarcode || '',
      product_name: newProductName,
      min_stock_alert: parseInt(newProductMinStock) || 5,
      selling_price: parseInt(newProductPrice),
      is_active: true
    }

    // Tambahkan ke products
    setProducts(prev => [...prev, newProductObj])

    // Tambahkan batch awal dengan stok 0
    setBatches(prev => [...prev, {
      id: 'b_' + Date.now(),
      product_id: newProductId,
      batch_stock_quantity: 0,
      expired_date: null
    }])

    // Reset Form
    setNewProductName('')
    setNewProductBarcode('')
    setNewProductMinStock(5)
    setNewProductPrice('')
    setShowAddProductModal(false)
    playSound('success')
    triggerHaptic(150)
  }

  // --- LOGIKA SCANNER SIMULASI ---
  const handleSimulateScan = (type) => {
    if (type === 'indomie') {
      const prod = products.find(p => p.id === 'p1')
      addToCart(prod)
      setScanMessage('BERHASIL SCAN: Indomie Goreng ditambahkan!')
      setTimeout(() => setScanMessage(''), 3000)
    } else if (type === 'susu') {
      const prod = products.find(p => p.id === 'p2')
      addToCart(prod)
      setScanMessage('BERHASIL SCAN: Susu UHT ditambahkan!')
      setTimeout(() => setScanMessage(''), 3000)
    } else if (type === 'unregistered') {
      playSound('error')
      triggerHaptic(200)
      const barcodeBaru = '8991234567890'
      setNewProductBarcode(barcodeBaru)
      setScanMessage('Barcode tidak terdaftar! Membuka form tambah barang...')
      setTimeout(() => {
        setScanMessage('')
        setCurrentView('stok')
        setShowAddProductModal(true)
      }, 1500)
    }
  }

  // Cari Manual (Filtered)
  const filteredProductsForSearch = useMemo(() => {
    if (!manualSearchQuery) return products.filter(p => p.is_active)
    return products.filter(p => 
      p.is_active && 
      (p.product_name.toLowerCase().includes(manualSearchQuery.toLowerCase()) || 
       p.barcode.includes(manualSearchQuery))
    )
  }, [products, manualSearchQuery])

  // Cari di Kasir (Filtered)
  const filteredProductsForKasir = useMemo(() => {
    if (!kasirSearchQuery) return products.filter(p => p.is_active)
    const q = kasirSearchQuery.toLowerCase()
    return products.filter(p => 
      p.is_active && 
      (p.product_name.toLowerCase().includes(q) || 
       p.barcode.includes(q))
    )
  }, [products, kasirSearchQuery])

  return (
    <div className="mx-auto min-h-screen max-w-md bg-base-100 flex flex-col shadow-2xl relative border-x border-gray-300">
      
      {/* --- HEADER APLIKASI --- */}
      <header className="bg-black text-white p-4 flex justify-between items-center sticky top-0 z-10 shadow-md border-b-2 border-yellow-400">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-black tracking-tight text-yellow-400">WARUNG IBU</span>
          <span className="badge badge-secondary font-black text-xs bg-yellow-400 text-black border-0">PWA MVP</span>
        </div>
        <div className="flex items-center gap-1">
          {currentView !== 'menu' && (
            <button 
              onClick={() => { triggerHaptic(50); setCurrentView('menu') }}
              className="btn btn-sm btn-ghost gap-1 font-black text-yellow-400 text-lg px-2"
            >
              <Home size={20} />
              Menu
            </button>
          )}
        </div>
      </header>

      {/* --- KONTEN AKTIF --- */}
      <main className="flex-1 p-4 pb-24 overflow-y-auto">

        {/* ========================================================
            1. VIEW: MENU UTAMA (DASHBOARD)
            ======================================================== */}
        {currentView === 'menu' && (
          <div className="flex flex-col gap-6 animate-fadeIn">
            
            {/* ALERT SUMMARY (MATA LANSIA - UKURAN BESAR & KONTRAS) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-red-100 border-4 border-red-600 rounded-3xl p-4 flex flex-col items-center justify-center text-center shadow-md">
                <span className="text-5xl text-red-700 font-black mb-1">
                  {alertSummary.redCount}
                </span>
                <span className="text-xl font-black text-red-800 leading-tight">
                  🔴 Kritis / Expired
                </span>
              </div>
              
              <div className="bg-yellow-100 border-4 border-yellow-600 rounded-3xl p-4 flex flex-col items-center justify-center text-center shadow-md">
                <span className="text-5xl text-yellow-700 font-black mb-1">
                  {alertSummary.yellowCount}
                </span>
                <span className="text-xl font-black text-yellow-800 leading-tight">
                  🟡 Stok Tipis
                </span>
              </div>
            </div>

            {/* INFORMASI PEMBANTU */}
            <div className="bg-blue-50 border-l-8 border-blue-500 p-4 rounded-r-3xl">
              <h3 className="font-black text-blue-900 text-xl flex items-center gap-2">
                <AlertCircle size={22} /> Hari Ini: 7 Juni 2026
              </h3>
              <p className="text-blue-955 text-lg font-bold">Silakan pilih menu raksasa di bawah untuk transaksi kasir atau kelola stok warung.</p>
            </div>

            {/* DUA TOMBOL RAKSASA UTAMA */}
            <div className="flex flex-col gap-5 mt-2">
              <button 
                onClick={() => { triggerHaptic(100); setCurrentView('kasir') }}
                className="btn bg-green-500 hover:bg-green-600 text-white py-12 rounded-3xl flex flex-col items-center justify-center gap-3 shadow-lg border-2 border-green-800 border-b-8 active:scale-95"
              >
                <ShoppingBag size={54} />
                <span className="text-3xl font-black tracking-wide">1. KASIR (JUAL)</span>
              </button>

              <button 
                onClick={() => { triggerHaptic(100); setCurrentView('stok') }}
                className="btn bg-blue-500 hover:bg-blue-600 text-white py-12 rounded-3xl flex flex-col items-center justify-center gap-3 shadow-lg border-2 border-blue-800 border-b-8 active:scale-95"
              >
                <Layers size={54} />
                <span className="text-3xl font-black tracking-wide">2. KELOLA STOK</span>
              </button>

              <button 
                onClick={() => { triggerHaptic(100); setCurrentView('scanner') }}
                className="btn bg-gray-900 hover:bg-black text-white py-6 rounded-2xl flex items-center justify-center gap-3 shadow-md border-2 border-black border-b-4 active:scale-95"
              >
                <Scan size={28} className="text-yellow-400" />
                <span className="text-xl font-black">Pindai Barcode (Kamera)</span>
              </button>
            </div>

          </div>
        )}

        {/* ========================================================
            2. VIEW: KELOLA STOK
            ======================================================== */}
        {currentView === 'stok' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            
            {/* Navigasi atas */}
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black text-gray-800">DAFTAR STOK</h2>
              <button 
                onClick={() => { triggerHaptic(50); setShowAddProductModal(true) }}
                className="btn bg-yellow-400 hover:bg-yellow-500 text-black border-2 border-black border-b-4 btn-md gap-2 rounded-xl text-lg font-black"
              >
                <Plus size={20} />
                Barang Baru
              </button>
            </div>

            {/* Daftar Produk */}
            <div className="flex flex-col gap-4 mt-2">
              {products.map(p => {
                const { totalStock, status, messages } = getProductStockAndStatus(p.id)
                const productBatches = batches.filter(b => b.product_id === p.id)

                // Indikator traffic light class
                let cardBorderClass = 'border-green-600 bg-green-50'
                let textStatus = '🟢 AMAN'
                if (status === 'red') {
                  cardBorderClass = 'border-red-600 bg-red-50'
                  textStatus = '🔴 KRITIS'
                } else if (status === 'yellow') {
                  cardBorderClass = 'border-yellow-600 bg-yellow-50'
                  textStatus = '🟡 TIPIS'
                }

                const isExpanded = expandedProductId === p.id

                return (
                  <div 
                    key={p.id} 
                    className={`border-4 rounded-3xl flex flex-col shadow-md overflow-hidden ${
                      p.is_active ? cardBorderClass : 'border-gray-400 bg-gray-150 opacity-60'
                    }`}
                  >
                    {/* ACCORDION HEADER (TOMBOL BESAR UNTUK DIKLIK LANSIA) */}
                    <div 
                      onClick={() => {
                        triggerHaptic(60)
                        setExpandedProductId(isExpanded ? null : p.id)
                      }}
                      className="p-4 flex justify-between items-center cursor-pointer hover:bg-gray-100 active:bg-gray-200 min-h-[76px]"
                    >
                      <div className="flex-1 pr-2">
                        <h3 className="text-2xl font-black text-gray-900 leading-tight">
                          {p.product_name}
                        </h3>
                        <span className="text-base font-bold text-gray-600 block mt-0.5">
                          {p.barcode ? `Barcode: ${p.barcode}` : 'Non-Barcode'}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <span className="font-black text-sm px-2.5 py-1 bg-white border border-gray-400 rounded-full shadow-sm whitespace-nowrap">
                          {p.is_active ? textStatus : '📁 DIARSIPKAN'}
                        </span>
                        
                        {/* Visual Chevron Cue */}
                        <div className="text-gray-955 bg-white border-2 border-black rounded-full p-1 shadow-sm flex items-center justify-center">
                          {isExpanded ? <ChevronUp size={28} className="stroke-[3]" /> : <ChevronDown size={28} className="stroke-[3]" />}
                        </div>
                      </div>
                    </div>

                    {/* EXPANDED STATE (DETIL PRODUK & STEPPERS) */}
                    {isExpanded && (
                      <div className="p-4 border-t-2 border-dashed border-gray-300 flex flex-col gap-3 bg-white/50 animate-fadeIn">
                        
                        {/* Alert Message Detail */}
                        {p.is_active && messages.length > 0 && (
                          <div className="flex flex-col gap-1 bg-white p-2 rounded-xl border border-gray-300">
                            {messages.map((msg, i) => (
                              <div key={i} className="text-base font-black text-red-700 flex items-center gap-1.5">
                                <AlertTriangle size={16} className="text-red-650" /> {msg}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Total Stok & Harga */}
                        <div className="flex justify-between items-center bg-white p-3 rounded-2xl border-2 border-gray-300">
                          <div>
                            <span className="text-gray-600 text-sm font-black block">HARGA JUAL</span>
                            <span className="text-2xl font-black text-green-700">
                              Rp {p.selling_price.toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-gray-600 text-sm font-black block">TOTAL STOK</span>
                            <span className="text-3xl font-black text-gray-955">
                              {totalStock}
                            </span>
                          </div>
                        </div>

                        {/* TAMPILAN BATCH (Setiap batch punya Expired Date dan Stepper +/- sendiri) */}
                        {p.is_active && (
                          <div className="flex flex-col gap-2 mt-1">
                            <span className="text-sm font-black text-gray-800 uppercase tracking-wider">Detail Batch Barang:</span>
                            {productBatches.map(b => (
                              <div key={b.id} className="bg-white p-3 rounded-2xl border border-gray-300 flex flex-col gap-2 shadow-sm">
                                <div className="flex justify-between items-center">
                                  <span className="text-base font-black text-gray-700 flex items-center gap-1">
                                    <Calendar size={16} /> Expired: {b.expired_date || 'Tidak Ada'}
                                  </span>
                                  <span className="badge bg-yellow-400 text-black border-2 border-black font-black text-sm px-2.5 py-1">Stok: {b.batch_stock_quantity}</span>
                                </div>

                                {/* STEPPER KASIR MATA LANSIA (BESAR, JAUH JANGKAUANNYA, KONTRAST TINGGI) */}
                                <div className="flex justify-between items-center gap-2 mt-1">
                                  <button 
                                    onClick={() => handleUpdateBatchStock(b.id, -10)}
                                    className="btn bg-gray-900 text-white border-2 border-black hover:bg-black font-black flex-1 py-4 text-lg rounded-xl"
                                  >
                                    -10
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateBatchStock(b.id, -1)}
                                    className="btn bg-gray-900 text-white border-2 border-black hover:bg-black font-black flex-1 py-4 text-xl rounded-xl"
                                  >
                                    -1
                                  </button>
                                  <div className="px-3 text-3xl font-black text-gray-950 min-w-[50px] text-center">
                                    {b.batch_stock_quantity}
                                  </div>
                                  <button 
                                    onClick={() => handleUpdateBatchStock(b.id, 1)}
                                    className="btn bg-gray-900 text-white border-2 border-black hover:bg-black font-black flex-1 py-4 text-xl rounded-xl"
                                  >
                                    +1
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateBatchStock(b.id, 10)}
                                    className="btn bg-gray-900 text-white border-2 border-black hover:bg-black font-black flex-1 py-4 text-lg rounded-xl"
                                  >
                                    +10
                                  </button>
                                </div>
                              </div>
                            ))}

                            {/* Tombol Tambah Batch Baru untuk Produk Ini */}
                            <button 
                              onClick={() => {
                                triggerHaptic(60);
                                const tgl = prompt('Masukkan Tanggal Expired baru (YYYY-MM-DD) atau kosongkan jika tidak ada:', '2026-09-30');
                                setBatches(prev => [...prev, {
                                  id: 'b_' + Date.now(),
                                  product_id: p.id,
                                  batch_stock_quantity: 5,
                                  expired_date: tgl || null
                                }]);
                                playSound('success');
                              }}
                              className="btn btn-sm bg-white hover:bg-yellow-50 text-black border-2 border-black w-full py-2.5 rounded-xl font-black text-base mt-1"
                            >
                              + Tambah Batch Tanggal Baru
                            </button>
                          </div>
                        )}

                        {/* Tombol Arsip */}
                        <div className="flex justify-end mt-2 pt-2 border-t-2 border-dashed border-gray-250">
                          <button 
                            onClick={() => handleArchiveProduct(p.id)}
                            className={`btn btn-sm font-black gap-1 rounded-xl py-2.5 px-4 text-base ${
                              p.is_active ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-green-600 hover:bg-green-700 text-white'
                            }`}
                          >
                            <Archive size={16} />
                            {p.is_active ? 'Arsipkan Barang' : 'Aktifkan Kembali'}
                          </button>
                        </div>

                      </div>
                    )}

                  </div>
                )
              })}
            </div>

          </div>
        )}

        {/* ========================================================
            3. VIEW: KASIR (POINT OF SALE)
            ======================================================== */}
        {currentView === 'kasir' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            
            <h2 className="text-2xl font-black text-gray-800">KASIR BELANJA</h2>

            {/* SEARCH BAR UNTUK KASIR */}
            <div className="flex flex-col gap-2 bg-white border-4 border-black p-4 rounded-3xl shadow-sm">
              <label className="text-xl font-black text-gray-950">Cari Barang / Barcode:</label>
              <div className="relative">
                <input 
                  type="text" 
                  placeholder="Ketik Nama Barang / Barcode..." 
                  value={kasirSearchQuery}
                  onChange={(e) => setKasirSearchQuery(e.target.value)}
                  className="input input-bordered w-full text-xl font-black py-7 pl-12 rounded-2xl border-4 border-black bg-white"
                />
                <Search size={24} className="absolute left-4 top-4 text-gray-500" />
                {kasirSearchQuery && (
                  <button 
                    onClick={() => setKasirSearchQuery('')}
                    className="btn btn-xs btn-circle absolute right-4 top-4.5 bg-gray-200"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* TABEL PILIH BARANG (SERING DIBELI / DI-FILTER) */}
            <div className="bg-gray-50 border-4 border-black rounded-3xl p-4">
              <span className="text-sm font-black text-gray-800 block mb-3 tracking-wider uppercase">Pilih Barang yang Dibeli:</span>
              
              {filteredProductsForKasir.length === 0 ? (
                <div className="text-center py-6 text-gray-500 font-black text-xl">
                  Barang tidak ditemukan.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredProductsForKasir.map(p => {
                    const { totalStock } = getProductStockAndStatus(p.id)
                    
                    // Disable card if stock is 0
                    const isOutOfStock = totalStock === 0

                    return (
                      <button 
                        key={p.id}
                        disabled={isOutOfStock}
                        onClick={() => addToCart(p)}
                        className={`btn h-auto py-5 px-3 rounded-2xl flex flex-col justify-between border-4 items-center text-center text-gray-950 shadow-md font-black ${
                          isOutOfStock 
                            ? 'bg-gray-200 border-gray-400 opacity-50 cursor-not-allowed text-gray-500'
                            : 'bg-white border-black hover:bg-yellow-100 active:scale-95'
                        }`}
                      >
                        <span className="text-xl font-black leading-tight text-gray-900">{p.product_name}</span>
                        <div className="mt-3 flex flex-col items-center">
                          <span className="text-lg font-black text-green-700">Rp {p.selling_price.toLocaleString('id-ID')}</span>
                          <span className="text-sm text-gray-600 mt-1 font-bold">Stok: {totalStock}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* DETAIL KERANJANG BELANJA */}
            <div className="bg-white border-4 border-black rounded-3xl p-4 shadow-md mt-2">
              <div className="flex justify-between items-center border-b-4 border-black pb-2 mb-3">
                <span className="text-xl font-black text-gray-900">KERANJANG BELANJA</span>
                <span className="badge bg-black text-yellow-400 border-0 font-black text-base px-3 py-2.5">{cart.length} Jenis</span>
              </div>

              {cart.length === 0 ? (
                <div className="text-center py-6 text-gray-500 font-black text-xl">
                  Keranjang Kosong. Silakan pilih barang di atas.
                </div>
              ) : (
                <div className="flex flex-col gap-4 max-h-60 overflow-y-auto">
                  {cart.map(item => (
                    <div key={item.product_id} className="flex flex-col gap-2 bg-gray-50 p-3 rounded-2xl border-2 border-gray-300">
                      <div className="flex justify-between items-start">
                        <span className="text-xl font-black text-gray-950 leading-tight">{item.product_name}</span>
                        <button 
                          onClick={() => removeFromCart(item.product_id)}
                          className="btn btn-sm btn-circle bg-red-600 hover:bg-red-700 text-white border-0 font-black"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      <div className="flex justify-between items-center mt-1">
                        <span className="text-base font-black text-green-700">
                          Rp {item.selling_price.toLocaleString('id-ID')} / pcs
                        </span>
                        
                        {/* Stepper Jumlah Belanja */}
                        <div className="flex items-center gap-1.5">
                          <button 
                            onClick={() => updateCartQuantity(item.product_id, -1)}
                            className="btn btn-md bg-gray-900 hover:bg-black text-white font-black rounded-xl border-2 border-black"
                          >
                            <Minus size={18} />
                          </button>
                          <span className="text-2xl font-black text-gray-950 w-8 text-center">{item.quantity}</span>
                          <button 
                            onClick={() => updateCartQuantity(item.product_id, 1)}
                            className="btn btn-md bg-gray-900 hover:bg-black text-white font-black rounded-xl border-2 border-black"
                          >
                            <Plus size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Total Bayar Display */}
              <div className="mt-4 border-t-4 border-dashed border-gray-400 pt-3 flex justify-between items-center">
                <span className="text-xl font-black text-gray-800">TOTAL BELANJA:</span>
                <span className="text-3xl font-black text-green-700">
                  Rp {totalBelanja.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            {/* SEKSI PEMBAYARAN & KANCING UANG PAS */}
            {totalBelanja > 0 && (
              <div className="bg-gray-950 text-white rounded-3xl p-4 flex flex-col gap-4 shadow-lg mt-2 border-2 border-black">
                <span className="text-sm font-black tracking-wider text-gray-400 uppercase">Input Uang yang Diterima (Bayar):</span>
                
                {/* Display Uang Diterima */}
                <div 
                  onClick={() => {
                    triggerHaptic(50);
                    setKeypadTarget('cash');
                    setKeypadValue(cashReceived.toString() || '');
                  }}
                  className="bg-black text-yellow-400 p-4 rounded-2xl text-center border-4 border-yellow-400 font-mono text-3xl font-black cursor-pointer hover:bg-gray-900"
                >
                  Rp {cashReceived.toLocaleString('id-ID')}
                  <span className="block text-sm font-sans text-gray-400 mt-1 font-bold">(Klik untuk ubah angka manual)</span>
                </div>

                {/* KANCING UANG PAS (NOMINAL SHORTCUT) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button 
                    onClick={() => { triggerHaptic(60); setCashReceived(10000) }}
                    className="btn h-auto py-4 bg-[#8b5cf6] hover:bg-[#7c3aed] text-white border-2 border-black font-black text-lg rounded-xl"
                  >
                    Rp 10.000
                  </button>
                  <button 
                    onClick={() => { triggerHaptic(60); setCashReceived(20000) }}
                    className="btn h-auto py-4 bg-[#10b981] hover:bg-[#059669] text-white border-2 border-black font-black text-lg rounded-xl"
                  >
                    Rp 20.000
                  </button>
                  <button 
                    onClick={() => { triggerHaptic(60); setCashReceived(50000) }}
                    className="btn h-auto py-4 bg-[#3b82f6] hover:bg-[#2563eb] text-white border-2 border-black font-black text-lg rounded-xl"
                  >
                    Rp 50.000
                  </button>
                  <button 
                    onClick={() => { triggerHaptic(60); setCashReceived(100000) }}
                    className="btn h-auto py-4 bg-[#ef4444] hover:bg-[#dc2626] text-white border-2 border-black font-black text-lg rounded-xl"
                  >
                    Rp 100.000
                  </button>
                  
                  <button 
                    onClick={() => { triggerHaptic(60); setCashReceived(totalBelanja) }}
                    className="btn col-span-2 bg-yellow-400 hover:bg-yellow-500 text-black border-2 border-black font-black text-2xl py-4.5 rounded-2xl border-b-8 border-yellow-700"
                  >
                    💸 Uang Pas (Rp {totalBelanja.toLocaleString('id-ID')})
                  </button>
                </div>

                {/* Tombol BAYAR & SELESAI */}
                <button 
                  onClick={handleCheckout}
                  disabled={cashReceived < totalBelanja}
                  className={`btn w-full text-white font-black text-2xl py-5 rounded-2xl border-2 border-black shadow-lg ${
                    cashReceived >= totalBelanja 
                      ? 'bg-green-600 hover:bg-green-700 border-b-8 border-green-800' 
                      : 'bg-gray-700 cursor-not-allowed opacity-50 text-gray-400'
                  }`}
                >
                  PROSES BAYAR & SELESAI
                </button>
              </div>
            )}

          </div>
        )}

        {/* ========================================================
            4. VIEW: CAMERA SCANNER SIMULATION & FALLBACK
            ======================================================== */}
        {currentView === 'scanner' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            
            <h2 className="text-2xl font-black text-gray-800">SCAN BARCODE</h2>

            {/* Toggle Error Mode Simulator */}
            <div className="flex items-center justify-between bg-yellow-50 border-4 border-yellow-400 p-3 rounded-2xl">
              <span className="text-base font-black text-yellow-900 leading-tight">Simulasikan Error Kamera:</span>
              <input 
                type="checkbox" 
                checked={scannerCameraError}
                onChange={(e) => { triggerHaptic(60); setScannerCameraError(e.target.checked) }}
                className="toggle toggle-error toggle-lg border-2 border-black" 
              />
            </div>

            {/* SCANNER VIEWPORT */}
            <div className="relative border-4 border-black rounded-3xl overflow-hidden bg-black aspect-video flex flex-col items-center justify-center text-center p-4">
              
              {!scannerCameraError ? (
                <>
                  {/* Mode Scanner Normal */}
                  <div className="absolute inset-0 bg-neutral-900 opacity-70 flex flex-col items-center justify-center">
                    <div className="w-48 h-48 border-4 border-yellow-400 border-dashed rounded-3xl animate-pulse flex items-center justify-center">
                      <Scan size={64} className="text-yellow-400" />
                    </div>
                  </div>
                  <span className="z-10 text-white font-bold text-lg mt-3">Menggunakan Kamera Belakang...</span>
                  <div className="z-10 flex flex-col gap-2 mt-4 w-full px-4">
                    <button 
                      onClick={() => handleSimulateScan('indomie')}
                      className="btn btn-sm bg-green-600 hover:bg-green-700 border-2 border-black text-white font-black"
                    >
                      Pindai Barcode Indomie
                    </button>
                    <button 
                      onClick={() => handleSimulateScan('susu')}
                      className="btn btn-sm bg-green-600 hover:bg-green-700 border-2 border-black text-white font-black"
                    >
                      Pindai Barcode Susu UHT
                    </button>
                    <button 
                      onClick={() => handleSimulateScan('unregistered')}
                      className="btn btn-sm bg-yellow-400 hover:bg-yellow-500 border-2 border-black text-black font-black"
                    >
                      Pindai Barcode Baru (Belum Terdaftar)
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Mode Camera Error (Graceful Fail) */}
                  <AlertCircle size={48} className="text-red-500 mb-2 animate-bounce" />
                  <span className="text-red-600 font-black text-2xl">⚠️ KAMERA TIDAK AKTIF</span>
                  <p className="text-gray-400 text-base mt-1 px-4 font-bold">Akses kamera ditolak atau perangkat tidak mendukung autofocus.</p>
                </>
              )}

              {/* Status Message */}
              {scanMessage && (
                <div className="absolute bottom-2 left-2 right-2 bg-yellow-400 text-black font-black p-2.5 text-center rounded-xl text-base z-20 border-2 border-black">
                  {scanMessage}
                </div>
              )}
            </div>

            {/* FALLBACK UI: PERSISTENT MANUAL SEARCH BUTTON OR FORM */}
            <div className="mt-2 flex flex-col gap-4">
              <div className="text-center font-black text-gray-500 text-lg">— ATAU CARI MANUAL —</div>

              {/* Input Pencarian Manual */}
              <div className="flex flex-col gap-2 bg-gray-50 border-4 border-black p-4 rounded-3xl">
                <label className="text-xl font-black text-gray-950">Cari Nama Barang / Scan Barcode:</label>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="Ketik Nama Barang..." 
                    value={manualSearchQuery}
                    onChange={(e) => setManualSearchQuery(e.target.value)}
                    className="input input-bordered w-full text-xl font-black py-7 pl-12 rounded-2xl border-4 border-black bg-white"
                  />
                  <Search size={24} className="absolute left-4 top-4 text-gray-500" />
                  {manualSearchQuery && (
                    <button 
                      onClick={() => setManualSearchQuery('')}
                      className="btn btn-xs btn-circle absolute right-4 top-4.5 bg-gray-200"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Hasil Pencarian Manual */}
                <div className="flex flex-col gap-2 mt-3 max-h-60 overflow-y-auto">
                  {filteredProductsForSearch.map(p => {
                    const { totalStock } = getProductStockAndStatus(p.id)
                    return (
                      <button 
                        key={p.id}
                        onClick={() => {
                          addToCart(p)
                          setScanMessage(`Ditambahkan: ${p.product_name}`)
                          setTimeout(() => setScanMessage(''), 2000)
                        }}
                        disabled={totalStock === 0}
                        className="btn h-auto py-4 px-4 bg-white border-2 border-gray-300 hover:bg-yellow-50 rounded-2xl flex justify-between items-center text-gray-900 font-black"
                      >
                        <div className="text-left">
                          <span className="text-xl font-black block text-gray-950">{p.product_name}</span>
                          <span className="text-base text-green-700 font-black block mt-0.5">
                            Rp {p.selling_price.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <span className="badge bg-black text-yellow-400 border-0 font-black text-base px-3 py-1">Stok: {totalStock}</span>
                      </button>
                    )
                  })}
                  {filteredProductsForSearch.length === 0 && (
                    <div className="text-center py-4 text-gray-500 font-black text-lg">
                      Barang tidak ditemukan.
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* --- MENU NAVIGASI BAWAH (MOBILE STICKY TABS) --- */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-black text-white grid grid-cols-4 border-t-4 border-yellow-400 shadow-2xl z-10">
        <button 
          onClick={() => { triggerHaptic(50); setCurrentView('menu') }}
          className={`py-3.5 flex flex-col items-center gap-1 font-black ${currentView === 'menu' ? 'bg-yellow-400 text-black border-t-4 border-black' : 'opacity-85 text-yellow-400'}`}
        >
          <Home size={24} />
          <span className="text-xs">MENU</span>
        </button>
        <button 
          onClick={() => { triggerHaptic(50); setCurrentView('kasir') }}
          className={`py-3.5 flex flex-col items-center gap-1 font-black ${currentView === 'kasir' ? 'bg-yellow-400 text-black border-t-4 border-black' : 'opacity-85 text-yellow-400'}`}
        >
          <ShoppingBag size={24} />
          <span className="text-xs">KASIR</span>
        </button>
        <button 
          onClick={() => { triggerHaptic(50); setCurrentView('stok') }}
          className={`py-3.5 flex flex-col items-center gap-1 font-black ${currentView === 'stok' ? 'bg-yellow-400 text-black border-t-4 border-black' : 'opacity-85 text-yellow-400'}`}
        >
          <Layers size={24} />
          <span className="text-xs">STOK</span>
        </button>
        <button 
          onClick={() => { triggerHaptic(50); setCurrentView('scanner') }}
          className={`py-3.5 flex flex-col items-center gap-1 font-black ${currentView === 'scanner' ? 'bg-yellow-400 text-black border-t-4 border-black' : 'opacity-85 text-yellow-400'}`}
        >
          <Scan size={24} />
          <span className="text-xs">SCAN</span>
        </button>
      </nav>

      {/* ========================================================
          MODAL OVERLAY: CUSTOM NUMERIC KEYPAD (UNTUK HARGA / BAYAR)
          ======================================================== */}
      {keypadTarget && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-80 flex items-end justify-center p-4">
          <div className="bg-white rounded-t-3xl p-5 w-full max-w-md flex flex-col gap-4 shadow-2xl border-t-4 border-black">
            <div className="flex justify-between items-center border-b-2 border-gray-300 pb-2">
              <span className="text-2xl font-black text-gray-900">
                {keypadTarget === 'price' ? 'Masukkan Harga Jual (Rp)' : 'Masukkan Uang Bayar (Rp)'}
              </span>
              <button 
                onClick={() => { triggerHaptic(60); setKeypadTarget(null); setKeypadValue('') }}
                className="btn btn-md btn-circle bg-gray-200 border-2 border-black font-black"
              >
                <X size={20} />
              </button>
            </div>

            {/* Display Input Sementara */}
            <div className="bg-gray-100 p-4 rounded-2xl text-right font-mono text-4xl font-black text-black border-4 border-black shadow-sm">
              Rp {(parseInt(keypadValue) || 0).toLocaleString('id-ID')}
            </div>

            {/* Grid Keypad */}
            <div className="grid grid-cols-3 gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                <button 
                  key={num}
                  onClick={() => handleKeypadPress(num)}
                  className="btn bg-gray-900 hover:bg-black text-white text-3xl py-6 rounded-2xl font-black border-2 border-black"
                >
                  {num}
                </button>
              ))}
              <button 
                onClick={() => handleKeypadPress('000')}
                className="btn bg-gray-900 hover:bg-black text-white text-2xl py-6 rounded-2xl font-black border-2 border-black"
              >
                000
              </button>
              <button 
                onClick={() => handleKeypadPress('0')}
                className="btn bg-gray-900 hover:bg-black text-white text-3xl py-6 rounded-2xl font-black border-2 border-black"
              >
                0
              </button>
              <button 
                onClick={() => handleKeypadPress('⌫')}
                className="btn bg-red-600 hover:bg-red-700 text-white text-2xl py-6 rounded-2xl font-black border-2 border-black"
              >
                ⌫
              </button>
            </div>

            <button 
              onClick={handleKeypadConfirm}
              className="btn bg-green-600 hover:bg-green-700 text-white text-2xl py-4.5 mt-2 rounded-2xl font-black border-2 border-black border-b-8 border-green-800"
            >
              KONFIRMASI ANGKA
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL OVERLAY: TAMBAH BARANG BARU
          ======================================================== */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-80 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm flex flex-col gap-4 shadow-2xl border-4 border-black animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b-2 border-gray-300 pb-2">
              <span className="text-xl font-black text-gray-900">TAMBAH BARANG BARU</span>
              <button 
                onClick={() => { triggerHaptic(60); setShowAddProductModal(false) }}
                className="btn btn-sm btn-circle bg-gray-200 border border-black font-black"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {/* Nama Barang */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text text-lg font-black text-gray-800">Nama Barang</span>
                </label>
                <input 
                  type="text" 
                  placeholder="Misal: Teh Kotak" 
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  className="input input-bordered w-full text-xl font-black border-4 border-black rounded-xl p-3 bg-white"
                />
              </div>

              {/* Barcode (Opsional) */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text text-lg font-black text-gray-800">Barcode (Bisa dikosongkan)</span>
                </label>
                <input 
                  type="text" 
                  placeholder="Scan atau Ketik Manual..." 
                  value={newProductBarcode}
                  onChange={(e) => setNewProductBarcode(e.target.value)}
                  className="input input-bordered w-full text-xl font-black border-4 border-black rounded-xl p-3 bg-white"
                />
              </div>

              {/* Harga Jual */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text text-lg font-black text-gray-800">Harga Jual (Rp)</span>
                </label>
                <div 
                  onClick={() => {
                    triggerHaptic(50);
                    setKeypadTarget('price');
                    setKeypadValue(newProductPrice.toString() || '');
                  }}
                  className="bg-gray-100 p-4 rounded-xl text-center border-4 border-black font-mono text-2xl font-black text-black cursor-pointer hover:bg-gray-200 shadow-sm"
                >
                  {newProductPrice ? `Rp ${newProductPrice.toLocaleString('id-ID')}` : 'KLIK UNTUK ISI HARGA'}
                </div>
              </div>

              {/* Batas Minimal Stok Alert */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text text-lg font-black text-gray-800">Peringatan Minimal Stok</span>
                </label>
                <div className="flex justify-between items-center gap-2">
                  <button 
                    onClick={() => setNewProductMinStock(prev => Math.max(1, prev - 1))}
                    className="btn bg-gray-900 hover:bg-black text-white font-black text-xl px-6 py-2 border-2 border-black"
                  >
                    -1
                  </button>
                  <span className="text-2xl font-black text-gray-900 w-12 text-center">{newProductMinStock}</span>
                  <button 
                    onClick={() => setNewProductMinStock(prev => prev + 1)}
                    className="btn bg-gray-900 hover:bg-black text-white font-black text-xl px-6 py-2 border-2 border-black"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={handleAddProduct}
              className="btn bg-green-650 hover:bg-green-700 text-white text-xl py-4.5 mt-2 rounded-xl font-black border-2 border-black border-b-8 border-green-800"
            >
              💾 SIMPAN BARANG
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          5. MODAL OVERLAY: TRANSAKSI SUKSES (SUCCESS OVERLAY)
          ======================================================== */}
      {showSuccessModal && lastTransaction && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-95 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm flex flex-col items-center justify-center text-center shadow-2xl border-4 border-green-600 animate-fadeIn">
            
            {/* Checkmark Bulat Hijau */}
            <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-4 border-2 border-green-500">
              <Check size={56} className="text-green-600 font-black" />
            </div>

            <span className="text-2xl font-black text-gray-900 uppercase tracking-wide">Transaksi Berhasil!</span>
            <span className="text-base font-bold text-gray-500 mt-1">Uang kembalian yang harus diberikan:</span>

            {/* TOTAL KEMBALIAN RAKSASA */}
            <div className="bg-green-50 border-4 border-green-600 text-green-700 p-5 rounded-2xl my-4 w-full">
              <span className="text-lg font-black text-green-600 block">KEMBALIAN</span>
              <span className="text-5xl font-black font-mono">
                Rp {lastTransaction.kembalian.toLocaleString('id-ID')}
              </span>
            </div>

            {/* Rincian Ringkas Transaksi */}
            <div className="w-full text-left bg-gray-50 border-2 border-gray-300 p-3 rounded-2xl text-base mb-4">
              <div className="flex justify-between border-b-2 pb-1 mb-1 font-black text-gray-500">
                <span>Rincian</span>
                <span>Jumlah</span>
              </div>
              <div className="flex justify-between font-black text-gray-700">
                <span>Total Belanja:</span>
                <span>Rp {lastTransaction.total.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between font-black text-gray-700">
                <span>Uang Diterima:</span>
                <span>Rp {lastTransaction.bayar.toLocaleString('id-ID')}</span>
              </div>
            </div>

            {/* Tombol Transaksi Baru */}
            <button 
              onClick={() => { triggerHaptic(80); setShowSuccessModal(false); setLastTransaction(null) }}
              className="btn bg-green-600 hover:bg-green-700 text-white w-full py-4 text-2xl font-black rounded-2xl border-2 border-black border-b-8 border-green-800 hover:scale-95 active:scale-95"
            >
              TRANSAKSI BARU
            </button>
          </div>
        </div>
      )}

    </div>
  )
}

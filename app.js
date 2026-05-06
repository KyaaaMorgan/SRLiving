const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const multer = require('multer');
const ExcelJS = require('exceljs');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');

const flash = require('connect-flash');


const app = express();
const PORT = 3000;

// Inisialisasi Flash Message
app.use(flash());


app.set('views', path.join(__dirname, 'views'));
// Mengatur folder static
app.use(express.static(path.join(__dirname, 'public')));



app.set('view engine', 'ejs');


// Middleware
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
// Konfigurasi Session dan Flash Message
app.use(session({
  secret: 'srliving_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set secure: true jika menggunakan HTTPS
}));

// Middleware untuk Flash Message
app.use((req, res, next) => {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  next();
});
// Konfigurasi Multer untuk Upload Gambar Avatar
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/uploads/avatars/');
  },
  filename: (req, file, cb) => {
    cb(null, 'avatar_' + req.session.user.id + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.jpg' && ext !== '.jpeg' && ext !== '.png') {
      return cb(new Error('Hanya file gambar yang diperbolehkan.'));
    }
    cb(null, true);
  }
});




// Koneksi ke database MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '', // Ganti dengan password MySQL kamu
  database: 'srliving' // Ganti dengan nama database kamu
});


app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});


app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
//app.use((req, res) => {
  //res.status(404).render('pages/404', { title: '404 - Halaman Tidak Ditemukan' });
//});

// Route Halaman Home
app.get('/home', async (req, res) => {
  try {
    const [villas] = await db.promise().query('SELECT * FROM villas');
    res.render('pages/home', {
      villas,
      title: 'Beranda | SRLiving'
    });
    
  } catch (error) {
    console.error('Gagal memuat data villa:', error);
    res.status(500).send('Terjadi kesalahan.');
  }
});
// Route GET halaman login
app.get('/login', (req, res) => {
  res.render('pages/login');
});

// Route GET halaman register
app.get('/register', (req, res) => {
  res.render('pages/register');
});

app.get('/', async (req, res) => {
  try {
    const [villas] = await db.promise().query('SELECT * FROM villas');
    res.render('pages/home', {
      villas,
      title: 'Beranda | SRLiving'
    });
    
  } catch (error) {
    console.error('Gagal memuat data villa:', error);
    res.status(500).send('Terjadi kesalahan.');
  }
});


// Route POST untuk login
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const [rows] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      req.flash('error_msg', 'Email tidak terdaftar.');
      return res.redirect('/login');
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      req.flash('error_msg', 'Kata sandi salah.');
      return res.redirect('/login');
    }

    // Simpan session user jika berhasil login
    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar_url: user.avatar_url
    };

    req.flash('success_msg', 'Berhasil login!');
    res.redirect('/dashboard');
  } catch (error) {
    console.error('Gagal login:', error);
    req.flash('error_msg', 'Terjadi kesalahan. Silakan coba lagi.');
    res.redirect('/login');
  }
  
});

// Route POST untuk register
app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const [rows] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length > 0) {
      req.flash('error_msg', 'Email sudah terdaftar. Silakan gunakan email lain.');
      return res.redirect('/register');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.promise().query(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name, email, hashedPassword]
    );

    req.flash('success_msg', 'Akun berhasil didaftarkan! Silakan login.');
    res.redirect('/login');
  } catch (error) {
    console.error('Gagal mendaftarkan akun:', error);
    req.flash('error_msg', 'Terjadi kesalahan. Silakan coba lagi.');
    res.redirect('/register');
  }
});



// Route Daftar Villa (Hanya untuk User Login)
app.get('/villas', isAuthenticated, async (req, res) => {
  try {
    const [villas] = await db.promise().query('SELECT * FROM villas');
    res.render('pages/villas', { villas: villas });
  } catch (error) {
    console.error(error);
    res.status(500).send('Terjadi kesalahan saat memuat daftar villa.');
  }
  
});




// Route Detail Villa
app.get('/villas/:id', (req, res) => {
  const villaId = req.params.id;
  const query = 'SELECT * FROM villas WHERE id = ?';
  
  db.query(query, [villaId], (err, results) => {
    if (err) {
      console.error('Gagal mengambil data villa:', err);
      return res.status(500).send('Gagal mengambil data villa.');
    }

    if (results.length === 0) {
      return res.status(404).send('Villa tidak ditemukan.');
    }

    res.render('pages/villa-detail', { villa: results[0] });
  });
});

//route about us
app.get('/about', (req, res) => {
  res.render('pages/about');
});

//route about us
app.get('/usr_about', (req, res) => {
  res.render('pages/usr_about');
});

// Route Profile
app.get('/profile', isAuthenticated, async (req, res) => {
  
  try {
    // Mendapatkan tiket aktif (check-out belum lewat)
    const [tickets] = await db.promise().query(
      'SELECT b.*, v.name AS villa_name FROM bookings b JOIN villas v ON b.villa_id = v.id WHERE b.user_id = ? AND b.check_out_date >= NOW()',
      [req.session.user.id]
    );

    // Mendapatkan histori pemesanan (sudah check-out)
    const [history] = await db.promise().query(
      'SELECT b.*, v.name AS villa_name FROM bookings b JOIN villas v ON b.villa_id = v.id WHERE b.user_id = ? AND b.check_out_date < NOW()',
      [req.session.user.id]
    );

    res.render('pages/profile', {
      user: req.session.user,
      tickets: tickets || [],
      history: history || [],
      success_msg: req.flash('success_msg'),
      error_msg: req.flash('error_msg')
    });
  } catch (error) {
    console.error('Gagal memuat profil:', error);
    res.status(500).send('Terjadi kesalahan. Silakan coba lagi.');
  }
  app.post('/profile/change-avatar', isAuthenticated, upload.single('avatar'), async (req, res) => {
    const userId = req.session.user.id;
    const avatarUrl = '/uploads/avatars/' + req.file.filename;
  
    try {
      await db.promise().query('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, userId]);
  
      // Update data avatar di session
      req.session.user.avatar_url = avatarUrl;
  
      req.flash('success_msg', 'Avatar berhasil diubah.');
      res.redirect('/profile');
    } catch (error) {
      console.error('Gagal mengganti avatar:', error);
      req.flash('error_msg', 'Gagal mengganti avatar.');
      res.redirect('/profile');
    }
  });
  

  
  // Route untuk mengedit profil
app.post('/profile/edit', isAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const { name, email } = req.body;

  try {
    await db.promise().query('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, userId]);
    // Update data user di session
    req.session.user.name = name;
    req.session.user.email = email;

    req.flash('success_msg', 'Profil berhasil diperbarui.');
    res.redirect('/profile');
  } catch (error) {
    console.error('Gagal mengupdate profil:', error);
    req.flash('error_msg', 'Gagal memperbarui profil.');
    res.redirect('/profile');
  }
});

// Route untuk mengganti password
app.post('/profile/change-password', isAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const { current_password, new_password, confirm_password } = req.body;

  try {
    const [rows] = await db.promise().query('SELECT * FROM users WHERE id = ?', [userId]);
    const user = rows[0];

    // Verifikasi password saat ini
    const isMatch = await bcrypt.compare(current_password, user.password);
    if (!isMatch) {
      req.flash('error_msg', 'Password saat ini salah.');
      return res.redirect('/profile');
    }

    // Verifikasi konfirmasi password baru
    if (new_password !== confirm_password) {
      req.flash('error_msg', 'Password baru dan konfirmasi tidak cocok.');
      return res.redirect('/profile');
    }

    // Hash password baru
    const hashedPassword = await bcrypt.hash(new_password, 10);
    await db.promise().query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

    req.flash('success_msg', 'Password berhasil diubah.');
    res.redirect('/profile');
  } catch (error) {
    console.error('Gagal mengganti password:', error);
    req.flash('error_msg', 'Gagal mengganti password.');
    res.redirect('/profile');
  }
});
});





// Route untuk halaman booking
app.get('/booking/:villaId', isAuthenticated, async (req, res) => {
  const villaId = req.params.villaId;
  const [villa] = await db.promise().query('SELECT * FROM villas WHERE id = ?', [villaId]);
  
  if (villa.length === 0) {
    return res.redirect('/villas');
  }

  res.render('pages/booking', {
    villa: villa[0],
    user: req.session.user
  });
});

// Route POST untuk Konfirmasi Booking
app.post('/booking/confirm', isAuthenticated, async (req, res) => {
  const { villa_id, customer_name, email, checkin_date, checkout_date } = req.body;
  
  try {
    // Ambil harga villa
    const [villa] = await db.promise().query('SELECT * FROM villas WHERE id = ?', [villa_id]);
    if (villa.length === 0) {
      req.flash('error_msg', 'Villa tidak ditemukan.');
      return res.redirect('/villas');
    }

    const villaPrice = villa[0].price;
    const totalDays = Math.ceil((new Date(checkout_date) - new Date(checkin_date)) / (1000 * 60 * 60 * 24));
    const totalPrice = totalDays * villaPrice;

    // Simpan booking
    await db.promise().query(
      'INSERT INTO bookings (user_id, villa_id, check_in_date, check_out_date, total_price) VALUES (?, ?, ?, ?, ?)',
      [req.session.user.id, villa_id, checkin_date, checkout_date, totalPrice]
    );

    req.flash('success_msg', 'Booking berhasil! Silakan cek profil untuk tiket Anda.');
    res.redirect('/profile');
  } catch (error) {
    console.error('Gagal booking:', error);
    req.flash('error_msg', 'Terjadi kesalahan saat booking. Silakan coba lagi.');
    res.redirect(`/villas/${villa_id}`);
  }
});




// Middleware untuk proteksi halaman dashboard
function isAuthenticated(req, res, next) {
  if (req.session.user) {
    return next();
  }
  req.flash('error_msg', 'Silakan login terlebih dahulu.');
  res.redirect('/login');
}

app.get('/dashboard', async (req, res) => {
  if (!req.session.user) {
    req.flash('error_msg', 'Silakan login terlebih dahulu.');
    return res.redirect('/login');
  }

  try {
    const [villas] = await db.promise().query('SELECT * FROM villas');

    res.render('pages/dashboard', { 
      user: req.session.user,
      success_msg: req.flash('success_msg'),
      villas: villas // ← Tambahkan ini agar bisa dipakai di EJS
    });

  } catch (error) {
    console.error('Gagal mengambil data villa:', error);
    res.status(500).send('Terjadi kesalahan saat memuat dashboard.');
  }
});


app.get('/availability', async (req, res) => {
  try {
    const [bookedDates] = await db.promise().query(`
      SELECT villa_id, check_in_date, check_out_date 
      FROM bookings 
      WHERE status IN ('Dibayar', 'Check-In')
    `);

    const [villas] = await db.promise().query(`
      SELECT * FROM villas 
      WHERE id NOT IN (
        SELECT villa_id 
        FROM bookings 
        WHERE status IN ('Dibayar', 'Check-In')
        AND CURDATE() BETWEEN check_in_date AND check_out_date
      )
    `);

    res.render('pages/availability', {
      bookedDates,
      availableVillas: villas,
      title: 'Ketersediaan Villa | SRLiving'
    });
  } catch (error) {
    console.error('Gagal mengambil data ketersediaan:', error);
    res.status(500).send('Terjadi kesalahan saat mengambil data.');
  }
});


// Route Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});


// Route Login Admin
app.get('/admin/login', (req, res) => {
  res.render('admin/login');
});

app.post('/admin/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    const [rows] = await db.promise().query('SELECT * FROM admins WHERE username = ?', [username]);
    if (rows.length === 0) {
      req.flash('error_msg', 'Username tidak terdaftar.');
      return res.redirect('/admin/login');
    }

    const admin = rows[0];
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      req.flash('error_msg', 'Password salah.');
      return res.redirect('/admin/login');
    }

    // Simpan session admin
    req.session.admin = {
      id: admin.id,
      username: admin.username
    };

    req.flash('success_msg', 'Berhasil login sebagai admin!');
    res.redirect('/admin/dashboard');
  } catch (error) {
    console.error('Gagal login admin:', error);
    req.flash('error_msg', 'Terjadi kesalahan. Silakan coba lagi.');
    res.redirect('/admin/login');
  }
});

// Middleware untuk proteksi halaman admin
function isAdminAuthenticated(req, res, next) {
  if (req.session.admin) {
    return next();
  }
  req.flash('error_msg', 'Silakan login terlebih dahulu.');
  res.redirect('/admin/login');
}

// Route Dashboard Admin (Hanya untuk admin login)
app.get('/admin/dashboard', isAdminAuthenticated, (req, res) => {
  res.render('admin/dashboard', { admin: req.session.admin });
});

// Route Logout Admin
app.get('/admin/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

// Route untuk halaman manajemen villa (admin)
app.get('/admin/manage-villas', isAdminAuthenticated, (req, res) => {
  db.query('SELECT * FROM villas', (err, villas) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Terjadi kesalahan server.');
    }    
    res.render('admin/manage-villas', { villas });
  });
});

// Route untuk menambahkan villa baru
app.post('/admin/manage-villas/add', isAdminAuthenticated, (req, res) => {
  const { name, location, description, price, image_url } = req.body;
  db.query(
    'INSERT INTO villas (name, location, description, price, image_url) VALUES (?, ?, ?, ?, ?)',
    [name, location, description, price, image_url],
    (err) => {
      if (err) {
        console.error(err);
        return res.status(500).send('Terjadi kesalahan server.');
      }      
      req.flash('success_msg', 'Villa berhasil ditambahkan.');
      res.redirect('/admin/manage-villas');
    }
  );
});

// Route untuk menghapus villa
app.post('/admin/manage-villas/delete/:id', isAdminAuthenticated, (req, res) => {
  const villaId = req.params.id;
  db.query('DELETE FROM villas WHERE id = ?', [villaId], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Terjadi kesalahan server.');
    }    
    req.flash('success_msg', 'Villa berhasil dihapus.');
    res.redirect('/admin/manage-villas');
  });
});

// Route untuk mengedit villa (menampilkan form edit)
app.get('/admin/manage-villas/edit/:id', isAdminAuthenticated, (req, res) => {
  const villaId = req.params.id;
  db.query('SELECT * FROM villas WHERE id = ?', [villaId], (err, villas) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Terjadi kesalahan server.');
    }
    
    res.render('admin/edit-villa', { villa: villas[0] });
  });
});

// Route untuk menyimpan hasil edit villa
app.post('/admin/manage-villas/edit/:id', isAdminAuthenticated, (req, res) => {
  const villaId = req.params.id;
  const { name, location, description, price, image_url } = req.body;
  db.query(
    'UPDATE villas SET name = ?, location = ?, description = ?, price = ?, image_url = ? WHERE id = ?',
    [name, location, description, price, image_url, villaId],
    (err) => {
      if (err) {
        console.error(err);
        return res.status(500).send('Terjadi kesalahan server.');
      }
      
      req.flash('success_msg', 'Villa berhasil diperbarui.');
      res.redirect('/admin/manage-villas');
    }
  );
});
// Route Manajemen Users
app.get('/admin/manage-users', (req, res) => {
  const query = 'SELECT * FROM users';
  db.query(query, (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Gagal mengambil data pengguna.');
    }
    res.render('admin/manage-users', { users: results });
  });
});

// Route Tambah Pengguna
app.post('/admin/manage-users/add', (req, res) => {
  const { name, email, password } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);

  const query = 'INSERT INTO users (name, email, password) VALUES (?, ?, ?)';
  db.query(query, [name, email, hashedPassword], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Gagal menambahkan pengguna.');
    }
    res.redirect('/admin/manage-users');
  });
});

// Route Hapus Pengguna
app.post('/admin/manage-users/delete/:id', (req, res) => {
  const userId = req.params.id;
  const query = 'DELETE FROM users WHERE id = ?';
  db.query(query, [userId], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Gagal menghapus pengguna.');
    }
    res.redirect('/admin/manage-users');
  });
});

// Route Edit Pengguna (GET dan POST)
app.get('/admin/manage-users/edit/:id', (req, res) => {
  const userId = req.params.id;
  const query = 'SELECT * FROM users WHERE id = ?';
  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Gagal mengambil data pengguna.');
    }
    res.render('admin/edit-user', { user: results[0] });
  });
});

app.post('/admin/manage-users/edit/:id', (req, res) => {
  const userId = req.params.id;
  const { name, email, password } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);

  const query = 'UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?';
  db.query(query, [name, email, hashedPassword, userId], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Gagal mengupdate data pengguna.');
    }
    res.redirect('/admin/manage-users');
  });
});

// Route Ganti Avatar User (Admin)
app.post('/admin/manage-users/change-avatar/:id', upload.single('avatar'), async (req, res) => {
  const userId = req.params.id;
  const avatarUrl = `/uploads/${req.file.filename}`;
  
  // Update avatar URL di database
  await User.update({ avatar_url: avatarUrl }, { where: { id: userId } });

  res.redirect('/admin/manage-users');
});

// Tampilkan halaman admin bookings
app.get('/admin/bookings', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT bookings.*, users.name AS nama_user, villas.name AS nama_villa
      FROM bookings
      JOIN users ON bookings.user_id = users.id
      JOIN villas ON bookings.villa_id = villas.id
    `);

    res.render('admin/bookings', { bookings: rows });
  } catch (err) {
    console.error('Gagal memuat bookings:', err);
    res.status(500).send('Terjadi kesalahan saat mengambil data bookings.');
  }
});

// Handle update status
app.post('/admin/bookings/:id/update-status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    await db.promise().query(`UPDATE bookings SET status = ? WHERE id = ?`, [status, id]);
    res.redirect('/admin/bookings');
  } catch (err) {
    console.error('Gagal mengupdate status:', err);
    res.status(500).send('Terjadi kesalahan saat mengupdate status.');
  }
});


// Perhatikan nama kolom check_in_date dan check_out_date sesuai dengan database
app.get('/admin/checks', async (req, res) => {
  try {
    const [bookings] = await db.promise().query(`
      SELECT bookings.*, users.name AS nama_user, villas.name AS nama_villa 
      FROM bookings
      JOIN users ON bookings.user_id = users.id
      JOIN villas ON bookings.villa_id = villas.id
    `);
    res.render('admin/admin-checks', { bookings });
  } catch (err) {
    console.error('Gagal mengambil data bookings:', err);
    res.status(500).send('Terjadi kesalahan.');
  }
});

// Update status ke Check-In
app.post('/admin/bookings/:id/checkin', async (req, res) => {
  try {
    await db.promise().query("UPDATE bookings SET status = 'Check-In' WHERE id = ?", [req.params.id]);
    res.redirect('/admin/checks');
  } catch (err) {
    console.error('Gagal check-in:', err);
    res.status(500).send('Terjadi kesalahan saat check-in.');
  }
});

// Update status ke Selesai (Check-Out)
app.post('/admin/bookings/:id/checkout', async (req, res) => {
  try {
    await db.promise().query("UPDATE bookings SET status = 'Selesai' WHERE id = ?", [req.params.id]);
    res.redirect('/admin/checks');
  } catch (err) {
    console.error('Gagal check-out:', err);
    res.status(500).send('Terjadi kesalahan saat check-out.');
  }
});



app.get('/admin/laporan', async (req, res) => {
  const filter = req.query.filter || 'bulan'; // Default: bulan
  let query = `
    SELECT bookings.*, users.name AS nama_user, villas.name AS nama_villa
    FROM bookings
    JOIN users ON bookings.user_id = users.id
    JOIN villas ON bookings.villa_id = villas.id
  `;

  if (filter === 'minggu') {
    query += ` WHERE WEEK(bookings.created_at) = WEEK(CURDATE()) AND YEAR(bookings.created_at) = YEAR(CURDATE())`;
  } else if (filter === 'bulan') {
    query += ` WHERE MONTH(bookings.created_at) = MONTH(CURDATE()) AND YEAR(bookings.created_at) = YEAR(CURDATE())`;
  } else if (filter === 'tahun') {
    query += ` WHERE YEAR(bookings.created_at) = YEAR(CURDATE())`;
  }

  try {
    const [bookings] = await db.promise().query(query);
    res.render('admin/laporan', { bookings, filter, title: 'Laporan Bulanan' });
  } catch (error) {
    console.error('Gagal memuat laporan:', error);
    res.status(500).send('Terjadi kesalahan.');
  }
});


// Export ke Excel
app.get('/admin/laporan/export', async (req, res) => {
  const filter = req.query.filter || 'bulan';
  let query = `
    SELECT bookings.*, users.name AS nama_user, villas.nama_villa
    FROM bookings
    JOIN users ON bookings.user_id = users.id
    JOIN villas ON bookings.villa_id = villas.id
  `;

  if (filter === 'minggu') {
    query += ` WHERE WEEK(bookings.created_at) = WEEK(CURDATE()) AND YEAR(bookings.created_at) = YEAR(CURDATE())`;
  } else if (filter === 'bulan') {
    query += ` WHERE MONTH(bookings.created_at) = MONTH(CURDATE()) AND YEAR(bookings.created_at) = YEAR(CURDATE())`;
  } else if (filter === 'tahun') {
    query += ` WHERE YEAR(bookings.created_at) = YEAR(CURDATE())`;
  }

  try {
    const [bookings] = await db.promise().query(query);
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Laporan');

    worksheet.columns = [
      { header: 'No', key: 'no', width: 5 },
      { header: 'Nama User', key: 'nama_user', width: 25 },
      { header: 'Villa', key: 'nama_villa', width: 25 },
      { header: 'Check-In', key: 'check_in_date', width: 15 },
      { header: 'Check-Out', key: 'check_out_date', width: 15 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Total', key: 'total_price', width: 15 },
    ];

    bookings.forEach((b, i) => {
      worksheet.addRow({
        no: i + 1,
        nama_user: b.nama_user,
        nama_villa: b.nama_villa,
        check_in_date: b.check_in_date,
        check_out_date: b.check_out_date,
        status: b.status,
        total_price: b.total_price,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=laporan.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Gagal ekspor:', error);
    res.status(500).send('Gagal mengunduh laporan.');
  }
});



// Middleware untuk memastikan hanya admin yang bisa mengakses
function isAdminAuthenticated(req, res, next) {
  if (req.session.admin) {
    return next();
  }
  req.flash('error_msg', 'Silakan login sebagai admin.');
  res.redirect('/admin/login');
}





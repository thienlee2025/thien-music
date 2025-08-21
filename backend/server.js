require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ensure upload dir
const UP_DIR = path.join(__dirname, process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(UP_DIR)) fs.mkdirSync(UP_DIR, { recursive: true });

// init sqlite
const DB_FILE = process.env.DB_FILE || './data/thienmusic.db';
const DB_DIR = path.dirname(DB_FILE);
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new sqlite3.Database(DB_FILE);
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    passwordHash TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    artist TEXT,
    genre TEXT,
    audioFilename TEXT,
    coverFilename TEXT,
    owner INTEGER,
    createdAt INTEGER
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS favorites (
    userId INTEGER,
    songId INTEGER,
    PRIMARY KEY (userId, songId)
  )`);
});

// serve media
app.use('/media', express.static(UP_DIR));

// helpers
function generateToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
}
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ message: 'No token' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UP_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    cb(null, Date.now() + '_' + Math.random().toString(36).slice(2) + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE || '30000000') } });

// routes
app.get('/', (req,res)=> res.json({ message: 'THIÊN MUSIC API (SQLite)' }));

// register
app.post('/auth/register', async (req,res)=>{
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing' });
  try {
    const hash = await bcrypt.hash(password, 10);
    db.run("INSERT INTO users (username, passwordHash) VALUES (?, ?)", [username, hash], function(err){
      if (err) return res.status(400).json({ message: 'Username exists' });
      const user = { id: this.lastID, username };
      const token = generateToken(user);
      res.json({ token, user });
    });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// login
app.post('/auth/login', (req,res)=>{
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing' });
  db.get("SELECT * FROM users WHERE username = ?", [username], async (err, row) => {
    if (err || !row) return res.status(400).json({ message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, row.passwordHash);
    if (!ok) return res.status(400).json({ message: 'Invalid credentials' });
    const user = { id: row.id, username: row.username };
    const token = generateToken(user);
    res.json({ token, user });
  });
});

// upload song (auth)
app.post('/songs/upload', authMiddleware, upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'cover', maxCount: 1 }]), (req,res)=>{
  const audio = req.files && req.files.audio && req.files.audio[0];
  if (!audio) return res.status(400).json({ message: 'Audio required' });
  const cover = req.files.cover && req.files.cover[0] ? req.files.cover[0].filename : null;
  const title = req.body.title || audio.originalname;
  const artist = req.body.artist || 'Unknown';
  const genre = req.body.genre || 'Nhạc Việt';
  const createdAt = Date.now();
  db.run("INSERT INTO songs (title, artist, genre, audioFilename, coverFilename, owner, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [title, artist, genre, audio.filename, cover, req.user.id, createdAt], function(err){
      if (err) return res.status(500).json({ message: 'Save failed' });
      db.get("SELECT * FROM songs WHERE id = ?", [this.lastID], (e,row)=> res.json({ song: row }));
    });
});

// list songs
app.get('/songs', (req,res)=>{
  const genre = req.query.genre;
  let q = "SELECT * FROM songs";
  const params = [];
  if (genre && genre !== 'All') { q += " WHERE genre = ?"; params.push(genre); }
  q += " ORDER BY createdAt DESC LIMIT 200";
  db.all(q, params, (err, rows)=> {
    if (err) return res.status(500).json({ message: 'Query failed' });
    res.json({ songs: rows });
  });
});

// favorite toggle
app.post('/songs/:id/fav', authMiddleware, (req,res)=>{
  const songId = parseInt(req.params.id, 10);
  const userId = parseInt(req.user.id, 10);
  db.get("SELECT 1 FROM favorites WHERE userId = ? AND songId = ?", [userId, songId], (err,row)=>{
    if (row) {
      db.run("DELETE FROM favorites WHERE userId = ? AND songId = ?", [userId, songId], function(e){
        db.all("SELECT songId FROM favorites WHERE userId = ?", [userId], (er,rows)=> {
          const favs = rows.map(r=>r.songId);
          return res.json({ favorites: favs });
        });
      });
    } else {
      db.run("INSERT INTO favorites (userId, songId) VALUES (?, ?)", [userId, songId], function(e){
        db.all("SELECT songId FROM favorites WHERE userId = ?", [userId], (er,rows)=> {
          const favs = rows.map(r=>r.songId);
          res.json({ favorites: favs });
        });
      });
    }
  });
});

// get user favorites
app.get('/me/favs', authMiddleware, (req,res)=>{
  db.all("SELECT songId FROM favorites WHERE userId = ?", [req.user.id], (err,rows)=>{
    res.json({ favorites: rows.map(r=>r.songId) });
  });
});

// delete song (owner)
app.delete('/songs/:id', authMiddleware, (req,res)=>{
  const id = parseInt(req.params.id, 10);
  db.get("SELECT * FROM songs WHERE id = ?", [id], (err,row)=>{
    if (!row) return res.status(404).json({ message:'Not found' });
    if (row.owner != req.user.id) return res.status(403).json({ message: 'Not owner' });
    const af = row.audioFilename ? path.join(UP_DIR, row.audioFilename) : null;
    const cf = row.coverFilename ? path.join(UP_DIR, row.coverFilename) : null;
    if (af && fs.existsSync(af)) fs.unlinkSync(af);
    if (cf && fs.existsSync(cf)) fs.unlinkSync(cf);
    db.run("DELETE FROM songs WHERE id = ?", [id], function(e){
      res.json({ message: 'Deleted' });
    });
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log('Server listening on', PORT));
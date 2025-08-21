import React, { useEffect, useState } from 'react';
import PlayerBar from './components/PlayerBar';

const API = import.meta.env.VITE_API_BASE || 'http://localhost:4000';
const GENRES = ['All','US-UK','K-POP','J-POP','Nhạc Việt','Remix'];

export default function App(){
  const [songs, setSongs] = useState([]);
  const [filter, setFilter] = useState('All');
  const [token, setToken] = useState(localStorage.getItem('thien:token') || '');
  const [user, setUser] = useState(()=>{
    try { return JSON.parse(localStorage.getItem('thien:user')||'null') } catch { return null }
  });
  const [favorites, setFavorites] = useState([]);
  const [current, setCurrent] = useState(null);

  async function loadSongs(){
    const res = await fetch(`${API}/songs?genre=${encodeURIComponent(filter)}`);
    const data = await res.json();
    setSongs(data.songs || []);
  }
  useEffect(()=>{ loadSongs(); }, [filter]);

  async function refreshFavs(){
    if (!token) return setFavorites([]);
    const r = await fetch(`${API}/me/favs`, { headers: { Authorization: 'Bearer ' + token }});
    const j = await r.json();
    setFavorites(j.favorites || []);
  }
  useEffect(()=>{ refreshFavs(); }, [token]);

  function logout(){
    setToken(''); setUser(null);
    localStorage.removeItem('thien:token');
    localStorage.removeItem('thien:user');
    setFavorites([]);
  }

  async function handleLogin(e){
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = { username: fd.get('username'), password: fd.get('password') };
    const r = await fetch(`${API}/auth/login`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)});
    const j = await r.json();
    if (j.token){
      setToken(j.token); setUser(j.user);
      localStorage.setItem('thien:token', j.token);
      localStorage.setItem('thien:user', JSON.stringify(j.user));
      await refreshFavs();
      alert('Đăng nhập thành công');
      e.target.reset();
    } else alert(j.message || 'Đăng nhập thất bại');
  }

  async function handleRegister(e){
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = { username: fd.get('username'), password: fd.get('password') };
    const r = await fetch(`${API}/auth/register`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)});
    const j = await r.json();
    if (j.token){
      setToken(j.token); setUser(j.user);
      localStorage.setItem('thien:token', j.token);
      localStorage.setItem('thien:user', JSON.stringify(j.user));
      await refreshFavs();
      alert('Đăng ký & đăng nhập thành công');
      e.target.reset();
    } else alert(j.message || 'Đăng ký thất bại');
  }

  async function handleUpload(e){
    e.preventDefault();
    if (!token) return alert('Đăng nhập để tải lên');
    const form = new FormData(e.target);
    const r = await fetch(`${API}/songs/upload`, { method:'POST', headers: { Authorization: 'Bearer ' + token }, body: form });
    const j = await r.json();
    if (j.song){
      setSongs(prev => [j.song, ...prev]);
      e.target.reset();
      alert('Tải lên thành công');
    } else alert(j.message || 'Upload lỗi');
  }

  async function toggleFav(id){
    if (!token) return alert('Đăng nhập để thêm yêu thích');
    const r = await fetch(`${API}/songs/${id}/fav`, { method:'POST', headers: { Authorization: 'Bearer ' + token }});
    const j = await r.json();
    if (j.favorites) setFavorites(j.favorites);
  }

  function playSong(s){
    setCurrent(s); // PlayerBar sẽ tự play khi current đổi
  }

  return (
    <div className="min-h-screen p-6">
      {/* Header */}
      <header className="flex justify-between items-center mb-6">
        <div className="text-2xl font-extrabold">THIÊN <span className="text-green-400">MUSIC</span></div>
        <div className="flex items-center gap-3">
          { token ? (
            <>
              <div className="text-sm">Xin chào, <strong>{user?.username}</strong></div>
              <button onClick={logout} className="px-3 py-1 bg-red-600 rounded">Logout</button>
            </>
          ) : (
            <div className="flex flex-col md:flex-row gap-2">
              <form onSubmit={handleLogin} className="flex gap-2">
                <input name="username" placeholder="user" className="px-2 py-1 rounded text-black" />
                <input name="password" type="password" placeholder="pass" className="px-2 py-1 rounded text-black" />
                <button className="px-3 py-1 bg-green-600 rounded">Login</button>
              </form>
              <form onSubmit={handleRegister} className="flex gap-2">
                <input name="username" placeholder="new user" className="px-2 py-1 rounded text-black" />
                <input name="password" type="password" placeholder="new pass" className="px-2 py-1 rounded text-black" />
                <button className="px-3 py-1 bg-blue-600 rounded">Register</button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Upload */}
      <section className="mb-5 bg-black/30 rounded p-3">
        <h3 className="text-lg font-semibold mb-2">Tải lên bài hát</h3>
        <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-2">
          <input type="file" name="audio" accept="audio/*" />
          <input type="file" name="cover" accept="image/*" />
          <input name="title" placeholder="Tiêu đề" className="px-2 py-1 rounded text-black" />
          <input name="artist" placeholder="Nghệ sĩ" className="px-2 py-1 rounded text-black" />
          <select name="genre" className="px-2 py-1 rounded text-black">
            {GENRES.filter(g=>g!=='All').map(g=> <option key={g} value={g}>{g}</option>)}
          </select>
          <button className="px-3 py-1 bg-indigo-600 rounded">Tải lên</button>
        </form>
      </section>

      {/* Genres */}
      <nav className="mb-4">
        <div className="flex gap-2">
          {GENRES.map(g => (
            <button key={g} onClick={()=>setFilter(g)} className={`px-3 py-1 rounded ${filter===g? 'bg-green-500' : 'bg-gray-700'}`}>{g}</button>
          ))}
        </div>
      </nav>

      {/* Songs grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-28">
        {songs.map(s => {
          const cover = s.coverFilename ? `${API}/media/${s.coverFilename}` : '';
          const isFav = favorites.includes(s.id);
          return (
            <div key={s.id} className="bg-gray-800 p-3 rounded shadow">
              <div className="h-40 rounded overflow-hidden mb-2 flex items-center justify-center bg-gray-700">
                {cover ? <img src={cover} className="w-full h-full object-cover" /> : <div className="text-xs text-gray-300">No Cover</div>}
              </div>
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-semibold">{s.title}</div>
                  <div className="text-sm text-gray-300">{s.artist}</div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <button onClick={()=>playSong(s)} className="px-3 py-1 bg-green-500 rounded">Play</button>
                  <button onClick={()=>toggleFav(s.id)} className={`text-sm ${isFav? 'text-yellow-300':'text-gray-300'}`}>{isFav? '♥':'♡'}</button>
                </div>
              </div>
            </div>
          )
        })}
      </section>

      {/* PlayerBar kiểu Zing MP3 */}
      <PlayerBar
        playlist={songs}
        current={current}
        setCurrent={setCurrent}
        apiBase={API}
        onToggleFav={(id)=> toggleFav(id)}
        isFav={ current ? favorites.includes(current.id) : false }
      />
    </div>
  );
}

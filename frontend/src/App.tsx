import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { Admin } from './admin/Admin'
import { LayoutProfe } from './app/LayoutProfe'
import { Aula } from './app/paginas/Aula'
import { Ayuda, AyudaEnviada } from './app/paginas/Ayuda'
import { Camino } from './app/paginas/Camino'
import { DetallePaso } from './app/paginas/DetallePaso'
import { Inicio } from './app/paginas/Inicio'
import { Login } from './app/paginas/Login'
import { Papeles } from './app/paginas/Papeles'

function NoEncontrada() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="m-0 text-base text-texto">Esta página no existe.</p>
      <Link to="/app" className="text-sm font-bold text-coral">
        Ir a mi proceso
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/app" replace />} />
        <Route path="/app/login" element={<Login />} />
        <Route path="/app" element={<LayoutProfe />}>
          <Route index element={<Inicio />} />
          <Route path="camino" element={<Camino />} />
          <Route path="paso/:pasoId" element={<DetallePaso />} />
          <Route path="ayuda" element={<Ayuda />} />
          <Route path="ayuda/enviada" element={<AyudaEnviada />} />
          <Route path="aula" element={<Aula />} />
          <Route path="aula/:pasoId" element={<Aula />} />
          <Route path="papeles" element={<Papeles />} />
        </Route>
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<NoEncontrada />} />
      </Routes>
    </BrowserRouter>
  )
}

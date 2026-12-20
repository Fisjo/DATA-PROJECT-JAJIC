import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { Admin } from './admin/Admin'
import { LayoutProfe } from './app/LayoutProfe'
import { Ayuda, AyudaEnviada } from './app/paginas/Ayuda'
import { Camino } from './app/paginas/Camino'
import { DetallePaso } from './app/paginas/DetallePaso'
import { Inicio } from './app/paginas/Inicio'
import { Login } from './app/paginas/Login'
import { Proximamente } from './app/paginas/Proximamente'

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
          <Route
            path="aula"
            element={<Proximamente titulo="Aula" texto="Aquí tendrás todos los vídeos, enlaces y materiales del programa." />}
          />
          <Route
            path="papeles"
            element={<Proximamente titulo="Papeles" texto="Aquí verás todos tus documentos y en qué estado está cada uno." />}
          />
        </Route>
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<NoEncontrada />} />
      </Routes>
    </BrowserRouter>
  )
}

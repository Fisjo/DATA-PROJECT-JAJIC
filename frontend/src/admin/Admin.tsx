import { Navigate, Route, Routes } from 'react-router-dom'
import { LayoutAdmin } from './LayoutAdmin'
import { Alta } from './paginas/Alta'
import { Cursos } from './paginas/Cursos'
import { Documentos } from './paginas/Documentos'
import { EditorRuta } from './paginas/EditorRuta'
import { FichaProfe } from './paginas/FichaProfe'
import { LoginAdmin } from './paginas/LoginAdmin'
import { Profes } from './paginas/Profes'
import { Resumen } from './paginas/Resumen'

/** /admin: panel del equipo (escritorio, ≥ 1280 px; usable desde 1024 px). */
export function Admin() {
  return (
    <Routes>
      <Route path="login" element={<LoginAdmin />} />
      <Route element={<LayoutAdmin />}>
        <Route index element={<Resumen />} />
        <Route path="profes" element={<Profes />} />
        <Route path="profes/:id" element={<FichaProfe />} />
        <Route path="alta" element={<Alta />} />
        <Route path="cursos" element={<Cursos />} />
        <Route path="cursos/:rutaId" element={<EditorRuta />} />
        <Route path="documentos" element={<Documentos />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}

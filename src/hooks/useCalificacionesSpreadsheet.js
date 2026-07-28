import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppContext } from '../context/AppContext.jsx';
import { db } from '../data/db.js';
import {
  getFilteredSpreadsheetData,
  getUmbralesColor,
  saveOrUpdateGrade,
  sortEvaluationsByFecha,
  sortStudentsByNombre,
  sortStudentsByNumLista,
  sortEvaluationsByCompleteness,
  filterEvaluationsByPeriodo
} from '../services/calificacionesSpreadsheetService.js';
import { getPeriodosGlobales } from '../services/periodosGlobalesService.js';
import { parseSpreadsheetParams } from '../services/deepLinkService.js';

/**
 * Hook principal para la pantalla de calificaciones tipo spreadsheet.
 * Encapsula filtros, ordenamiento, datos de tabla, umbrales y guardado.
 *
 * @returns {{
 *   students: Array,
 *   evaluations: Array,
 *   gradesMap: Object,
 *   loading: boolean,
 *   filters: { grupoId: string, periodoId: string, asignaturaId: string, areaId: string },
 *   setFilter: (filterName: string, value: string) => void,
 *   clearFilter: (filterName: string) => void,
 *   sortConfig: { field: 'numLista'|'fecha'|'nombre'|'tareaFinalizada', direction: 'asc'|'desc' },
 *   setSortConfig: (config: { field: string, direction: string }) => void,
 *   umbrales: { verde: number, amarillo: number },
 *   saveGrade: (studentId: string, evaluationId: string, temaId: string, valor: number) => Promise<void>,
 *   savingCellKey: string|null,
 *   gruposOptions: Array<{ id: string, nombre: string }>,
 *   periodosOptions: Array<{ id: string, nombre: string }>,
 *   asignaturasOptions: Array<{ id: string, nombre: string }>,
 *   areasOptions: Array<{ id: string, nombre: string }>,
 * }}
 */
export function useCalificacionesSpreadsheet() {
  const { activeGroupId } = useAppContext();
  const [searchParams] = useSearchParams();

  // ─── Estado de filtros (inicializado con deep-link params si existen) ───────
  const [filters, setFilters] = useState(() => {
    const deepLinkFilters = parseSpreadsheetParams(searchParams);
    return {
      grupoId: deepLinkFilters.grupoId || activeGroupId || '',
      periodoId: deepLinkFilters.periodoId || '',
      asignaturaId: deepLinkFilters.asignaturaId || '',
      areaId: '',
      // temaId eliminado: no hay UI para seleccionarlo y causa que el maestro
      // no vea otras evaluaciones sin saber por qué
    };
  });

  // ─── Estado de ordenamiento ─────────────────────────────────────────────────
  const [sortConfig, setSortConfig] = useState({
    field: 'numLista',
    direction: 'asc'
  });

  // ─── Estado de datos ────────────────────────────────────────────────────────
  const [students, setStudents] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [gradesMap, setGradesMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });
  const [savingCellKey, setSavingCellKey] = useState(null);

  // ─── Opciones de filtros ────────────────────────────────────────────────────
  const [gruposOptions, setGruposOptions] = useState([]);
  const [periodosOptions, setPeriodosOptions] = useState([]);
  const [asignaturasOptions, setAsignaturasOptions] = useState([]);
  const [areasOptions, setAreasOptions] = useState([]);

  // ─── Sincronizar activeGroupId de AppContext ────────────────────────────────
  // Usar el patrón "sync external store" con setState en render (React 19 pattern)
  const [prevActiveGroupId, setPrevActiveGroupId] = useState(activeGroupId);
  if (activeGroupId !== prevActiveGroupId) {
    setPrevActiveGroupId(activeGroupId);
    if (activeGroupId) {
      setFilters(prev => ({
        ...prev,
        grupoId: activeGroupId
      }));
    }
  }

  // ─── Cargar opciones de filtros estáticas (grupos, asignaturas, áreas) ──────
  useEffect(() => {
    async function loadFilterOptions() {
      try {
        const [grupos, asignaturas, areas] = await Promise.all([
          db.grupos.toArray(),
          db.asignaturas.toArray(),
          db.areasEvaluacion.toArray()
        ]);

        setGruposOptions(grupos.map(g => ({ id: g.id, nombre: g.nombre })));
        setAreasOptions(areas.map(a => ({ id: String(a.id), nombre: a.nombre })));

        // Si hay asignaturas configuradas en el Centro de Configuración, usarlas
        if (asignaturas.length > 0) {
          setAsignaturasOptions(asignaturas.map(a => ({ id: String(a.id), nombre: a.nombre })));
        } else {
          // Fallback: extraer nombres únicos de temas del grupo activo como "asignaturas"
          // Esto ocurre cuando el maestro aún no ha configurado asignaturas formales
          const grupoId = activeGroupId || null;
          if (grupoId) {
            const temas = await db.temas.where('grupoId').equals(grupoId).toArray();
            const nombresUnicos = [...new Set(temas.map(t => t.nombre))];
            setAsignaturasOptions(nombresUnicos.map((nombre, idx) => ({
              id: `tema_${idx}`,
              nombre,
              esTemaFallback: true
            })));
          } else {
            setAsignaturasOptions([]);
          }
        }
      } catch (error) {
        console.error('Error al cargar opciones de filtros:', error);
      }
    }

    loadFilterOptions();
  }, [activeGroupId]);

  // ─── Cargar periodos del ciclo escolar activo ───────────────────────────────
  useEffect(() => {
    async function loadPeriodos() {
      try {
        const periodos = await getPeriodosGlobales();
        setPeriodosOptions(periodos.map(p => ({ id: String(p.id), nombre: p.nombre })));
      } catch (error) {
        console.error('Error al cargar periodos:', error);
        setPeriodosOptions([]);
      }
    }

    loadPeriodos();
  }, []);

  // ─── Cargar datos del spreadsheet cuando cambian los filtros ────────────────
  useEffect(() => {
    async function loadSpreadsheetData() {
      if (!filters.grupoId) {
        setStudents([]);
        setEvaluations([]);
        setGradesMap({});
        return;
      }

      setLoading(true);
      try {
        const data = await getFilteredSpreadsheetData(filters);
        setStudents(data.students);
        setEvaluations(data.evaluations);
        setGradesMap(data.gradesMap);
      } catch (error) {
        console.error('Error al cargar datos del spreadsheet:', error);
        setStudents([]);
        setEvaluations([]);
        setGradesMap({});
      } finally {
        setLoading(false);
      }
    }

    loadSpreadsheetData();
  }, [filters.grupoId, filters.asignaturaId, filters.areaId]); // periodoId se aplica en cliente vía useMemo

  // ─── Filtrar evaluaciones por periodo ─────────────────────────────────────
  const filteredEvaluations = useMemo(() => {
    return filterEvaluationsByPeriodo(evaluations, filters.periodoId);
  }, [evaluations, filters.periodoId]);

  // ─── Aplicar ordenamiento a estudiantes ─────────────────────────────────────
  const sortedStudents = useMemo(() => {
    if (sortConfig.field === 'nombre') {
      return sortStudentsByNombre(students, sortConfig.direction);
    }
    if (sortConfig.field === 'numLista') {
      return sortStudentsByNumLista(students, sortConfig.direction);
    }
    return students;
  }, [students, sortConfig.field, sortConfig.direction]);

  // ─── Aplicar ordenamiento a evaluaciones ────────────────────────────────────
  const sortedEvaluations = useMemo(() => {
    if (sortConfig.field === 'fecha') {
      return sortEvaluationsByFecha(filteredEvaluations, sortConfig.direction);
    }
    if (sortConfig.field === 'tareaFinalizada') {
      // Construir mapa de conteos de calificaciones por evaluación
      const gradesCountMap = {};
      for (const evaluation of filteredEvaluations) {
        gradesCountMap[evaluation.id] = 0;
      }
      for (const key of Object.keys(gradesMap)) {
        const evaluationId = key.split('_')[1];
        if (gradesCountMap[evaluationId] !== undefined) {
          gradesCountMap[evaluationId]++;
        }
      }
      return sortEvaluationsByCompleteness(
        filteredEvaluations,
        gradesCountMap,
        sortedStudents.length,
        sortConfig.direction
      );
    }
    return filteredEvaluations;
  }, [filteredEvaluations, gradesMap, sortedStudents.length, sortConfig.field, sortConfig.direction]);

  // ─── setFilter con lógica de encadenamiento ────────────────────────────────
  const setFilter = useCallback((filterName, value) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
  }, []);

  // ─── clearFilter ───────────────────────────────────────────────────────────
  const clearFilter = useCallback((filterName) => {
    setFilters(prev => ({ ...prev, [filterName]: '' }));
  }, []);

  // ─── saveGrade con indicador de celda en guardado ──────────────────────────
  const saveGrade = useCallback(async (studentId, evaluationId, temaId, valor) => {
    const cellKey = `${studentId}_${evaluationId}`;
    setSavingCellKey(cellKey);

    try {
      const result = await saveOrUpdateGrade({
        estudianteId: studentId,
        evaluacionId: evaluationId,
        temaId,
        valor
      });

      // Actualización optimista del gradesMap local
      setGradesMap(prev => ({
        ...prev,
        [cellKey]: {
          id: result.id,
          estudianteId: studentId,
          evaluacionId: evaluationId,
          temaId,
          valor,
          fechaRegistro: new Date().toISOString()
        }
      }));
    } finally {
      setSavingCellKey(null);
    }
  }, []);

  return {
    students: sortedStudents,
    evaluations: sortedEvaluations,
    gradesMap,
    loading,
    filters,
    setFilter,
    clearFilter,
    sortConfig,
    setSortConfig,
    umbrales,
    saveGrade,
    savingCellKey,
    gruposOptions,
    periodosOptions,
    asignaturasOptions,
    areasOptions,
  };
}

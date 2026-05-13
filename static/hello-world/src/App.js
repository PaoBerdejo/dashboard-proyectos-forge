import React, { useEffect, useState } from 'react';
import { requestJira } from '@forge/bridge';
import './App.css';

function App() {
  const [step, setStep] = useState(1); // 1: Categoría, 1.5: Sub-PMO, 2: Lista, 3: Dashboard
  const [category, setCategory] = useState(null); // DIRECCION, PMO, UN
  const [subCategory, setSubCategory] = useState(null); // CHIEF_SM, SM (solo para PMO)
  const [filterList, setFilterList] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);

  // IDs de campos
  const FIELDS = {
    DIRECCION: 'customfield_10630',
    CHIEF_SM: 'customfield_10554',
    SM: 'customfield_10555',
    UNIDAD_NEGOCIO: 'customfield_10551'
  };

  // Cargar lista dinámica de responsables/opciones
  const loadDynamicFilters = async (fieldId, catName, subCatName = null) => {
    setLoading(true);
    setCategory(catName);
    setSubCategory(subCatName);
    
    try {
      const jql = `issuetype = Proyecto AND "${fieldId}" is not EMPTY`;
      const response = await requestJira(
        `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${fieldId}&maxResults=100`,
        { headers: { Accept: 'application/json' } }
      );

      const data = await response.json();
      const values = new Set();
      
      (data.issues || []).forEach(issue => {
        const fieldVal = issue.fields[fieldId];
        if (!fieldVal) return;

        // Manejo por tipo de campo
        if (fieldId === FIELDS.CHIEF_SM || fieldId === FIELDS.SM) {
          // User Picker
          values.add(JSON.stringify({ id: fieldVal.accountId, name: fieldVal.displayName }));
        } else if (Array.isArray(fieldVal)) {
          // Select List (multiple choices) - Caso Unidad de Negocio
          fieldVal.forEach(opt => values.add(opt.value || opt));
        } else {
          // Dropdown / Select List (single)
          values.add(fieldVal.value || fieldVal);
        }
      });

      const finalArray = Array.from(values).map(v => 
        (fieldId === FIELDS.CHIEF_SM || fieldId === FIELDS.SM) ? JSON.parse(v) : v
      );

      setFilterList(finalArray.sort((a, b) => (a.name || a).localeCompare(b.name || b)));
      setStep(2);
    } catch (e) {
      console.error("Error al cargar filtros:", e);
      alert("Error al obtener datos de Jira.");
    } finally {
      setLoading(false);
    }
  };

  // Cargar Proyectos para el Tablero
  const loadDashboard = async () => {
    setLoading(true);
    try {
      let activeField = '';
      let jql = '';

      if (category === 'DIRECCION') {
        activeField = FIELDS.DIRECCION;
        jql = `issuetype = Proyecto AND "${activeField}" = "${selectedFilter}" AND ("Start date[Date]" >= startOfYear() OR duedate >= startOfYear())`;
      } else if (category === 'PMO') {
        activeField = subCategory === 'CHIEF' ? FIELDS.CHIEF_SM : FIELDS.SM;
        jql = `issuetype = Proyecto AND "${activeField}" = "${selectedFilter.id}"`;
      } else {
        activeField = FIELDS.UNIDAD_NEGOCIO;
        jql = `issuetype = Proyecto AND "${activeField}" = "${selectedFilter}"`;
      }

      const response = await requestJira(
        `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=summary,${FIELDS.DIRECCION},customfield_12636,duedate,status&maxResults=100`,
        { headers: { Accept: 'application/json' } }
      );

      const data = await response.json();
      setProjects((data.issues || []).map(issue => ({
        key: issue.key,
        name: issue.fields.summary,
        progress: issue.fields.customfield_12636 || 0,
        director: issue.fields[FIELDS.DIRECCION]?.value || '---',
        dueDate: issue.fields.duedate || '---',
        status: issue.fields.status?.name || '---'
      })));
      setStep(3);
    } catch (e) {
      console.error("Error al cargar dashboard:", e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-box">Consultando Jira...</div>;

  return (
    <div className="main-wrapper">
      {/* PASO 1: CATEGORÍAS PRINCIPALES */}
      {step === 1 && (
        <div className="selection-screen">
          <div className="search-container">
            <span className="subtitle">PANEL DE CONTROL TI</span>
            <h1 className="director-title">Selecciona Categoría</h1>
            <div className="category-grid">
              <button onClick={() => loadDynamicFilters(FIELDS.DIRECCION, 'DIRECCION')}>DIRECCIÓN</button>
              <button onClick={() => setStep(1.5)}>PMO</button>
              <button onClick={() => loadDynamicFilters(FIELDS.UNIDAD_NEGOCIO, 'UN')}>UNIDAD DE NEGOCIO</button>
            </div>
          </div>
        </div>
      )}

      {/* PASO 1.5: SUB-CATEGORÍA PMO */}
      {step === 1.5 && (
        <div className="selection-screen">
          <div className="search-container">
            <button className="back-link" onClick={() => setStep(1)}>← Regresar</button>
            <span className="subtitle">PMO</span>
            <h1 className="director-title">Tipo de Responsable</h1>
            <div className="category-grid">
              <button onClick={() => loadDynamicFilters(FIELDS.CHIEF_SM, 'PMO', 'CHIEF')}>CHIEF SCRUM MASTER</button>
              <button onClick={() => loadDynamicFilters(FIELDS.SM, 'PMO', 'SM')}>SCRUM MASTER</button>
            </div>
          </div>
        </div>
      )}

      {/* PASO 2: SELECCIÓN DE RESPONSABLE ESPECÍFICO */}
      {step === 2 && (
        <div className="selection-screen">
          <div className="search-container">
            <button className="back-link" onClick={() => category === 'PMO' ? setStep(1.5) : setStep(1)}>← Regresar</button>
            <span className="subtitle">{subCategory ? `${category} > ${subCategory}` : category}</span>
            <h1 className="director-title">Selecciona de la lista</h1>
            <select className="custom-select" onChange={(e) => setSelectedFilter(subCategory ? JSON.parse(e.target.value) : e.target.value)}>
              <option value="">Seleccionar...</option>
              {filterList.map((item, i) => (
                <option key={i} value={subCategory ? JSON.stringify(item) : item}>
                  {subCategory ? item.name : item}
                </option>
              ))}
            </select>
            <button className="new-request-btn" onClick={loadDashboard} disabled={!selectedFilter}>Ver Proyectos</button>
          </div>
        </div>
      )}

      {/* PASO 3: EL TABLERO */}
      {step === 3 && (
        <>
          <header className="main-header">
            <div className="header-content">
              <button className="back-link" onClick={() => setStep(2)}>← Cambiar Selección</button>
              <span className="subtitle">RESULTADOS:</span>
              <h1 className="director-title">{subCategory ? selectedFilter.name : selectedFilter}</h1>
            </div>
          </header>
          <div className="dashboard-grid">
            {projects.map(project => (
              <div className="card-dashboard" key={project.key}>
                <div className="card-header">
                  <div className="project-name">{project.name}</div>
                  <div className="issue-key">{project.key}</div>
                </div>
                <div className="status-pill">{project.status}</div>
                <div className="progress-block">
                  <span className="progress-tag">Desarrollo</span>
                  <div className="progress-row">
                    <div className="bar-container">
                      <div className="bar-active" style={{ width: `${project.progress}%` }}></div>
                    </div>
                    <span className="percentage-display">{Number(project.progress).toFixed(1)}%</span>
                  </div>
                </div>
                <hr className="line-divider" />
                <div className="footer-flex">
                  <div><span className="field-label">Dir TI:</span> {project.director}</div>
                  <div><span className="field-label">Meta:</span> {project.dueDate}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default App;
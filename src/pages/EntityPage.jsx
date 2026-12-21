import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, unwrap } from '../api.js';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';

const emptyForm = (columns) => {
  const out = {};
  for (const col of columns) if (!col.readonly && col.key !== 'id') out[col.key] = col.type === 'boolean' ? 0 : '';
  return out;
};

export default function EntityPage({ entityKey, entity, t, lang, settings, search, toast }) {
  const [data, setData] = useState({ rows: [], total: 0, page: 1, pages: 1 });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(entity ? entity.defaultSort : 'id');
  const [dir, setDir] = useState(entity ? entity.defaultDir : 'desc');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [confirmRow, setConfirmRow] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [importer, setImporter] = useState(null);

  const pageSize = Number(settings.pageSize) || 25;
  const columns = entity ? entity.columns : [];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await unwrap(api.list(entityKey, { page, pageSize, search, sort, dir }));
      setData(result);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [entityKey, page, pageSize, search, sort, dir, toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  const openNew = () => { setForm(emptyForm(columns)); setErrors({}); setEditing({}); };
  const openEdit = (row) => {
    const next = {};
    for (const col of columns) if (!col.readonly && col.key !== 'id') next[col.key] = row[col.key] ?? '';
    setForm(next); setErrors({}); setEditing(row);
  };

  const save = async () => {
    try {
      const result = await unwrap(api.save(entityKey, { ...form, id: editing && editing.id }));
      if (result && result.ok === false) { setErrors(result.errors || {}); return; }
      toast(t('saved'));
      setEditing(null);
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const remove = async () => {
    try {
      await unwrap(api.remove(entityKey, confirmRow.id));
      toast(t('deleted'));
      setConfirmRow(null);
      load();
    } catch (error) { toast(error.message, 'error'); }
  };

  const doExport = async (format) => {
    setExportOpen(false);
    try {
      const result = await unwrap(api.exportFile(entityKey, format, { search }));
      if (result && result.canceled) return;
      toast(`${t('export')}: ${result.file} (${result.rows ?? ''})`);
    } catch (error) { toast(error.message, 'error'); }
  };

  const pickImport = async () => {
    try {
      const picked = await unwrap(api.importPick(entityKey));
      if (!picked || picked.canceled) return;
      setImporter({ step: 1, ...picked, mapping: picked.mapping || {}, preview: null });
    } catch (error) { toast(error.message, 'error'); }
  };

  const runPreview = async () => {
    try {
      const preview = await unwrap(api.importPreview(entityKey, importer.token, importer.mapping));
      setImporter((prev) => ({ ...prev, step: 2, preview }));
    } catch (error) { toast(error.message, 'error'); }
  };

  const runCommit = async () => {
    try {
      const result = await unwrap(api.importCommit(entityKey, importer.token, importer.mapping));
      if (result && result.ok === false) { toast(`${t('errors')}: ${result.errors.length}`, 'error'); return; }
      toast(`${t('confirmImport')}: ${result.inserted}`);
      setImporter(null);
      load();
    } catch (error) { toast(error.message, 'error'); }
  };

  const title = entity ? (entity.label[lang] || entity.label.en) : entityKey;

  return (
    <div>
      <div className="toolbar">
        <button className="btn primary" onClick={openNew}>+ {t('new')}</button>
        <div className="dropdown">
          <button className="btn" onClick={() => setExportOpen((v) => !v)}>⤓ {t('export')}</button>
          {exportOpen ? (
            <div className="dropdown-menu">
              <button onClick={() => doExport('pdf')}>{t('exportPdf')}</button>
              <button onClick={() => doExport('xlsx')}>{t('exportExcel')}</button>
              <button onClick={() => doExport('csv')}>{t('exportCsv')}</button>
              <button onClick={() => doExport('json')}>{t('exportJson')}</button>
            </div>
          ) : null}
        </div>
        <button className="btn" onClick={pickImport}>⤒ {t('import')}</button>
        <div className="grow" />
        <span className="cell-muted">{loading ? '…' : `${data.total} ${t('rows')}`}</span>
      </div>

      <DataTable
        columns={columns}
        rows={data.rows}
        sort={sort}
        dir={dir}
        lang={lang}
        t={t}
        onSort={(key) => { setDir(sort === key && dir === 'asc' ? 'desc' : 'asc'); setSort(key); }}
        onEdit={openEdit}
        onDelete={setConfirmRow}
      />

      <div className="pager">
        <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹</button>
        <span>{t('page')} {data.page} {t('of')} {data.pages}</span>
        <button className="btn" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>›</button>
        <div className="spacer" />
        <span className="cell-muted">{data.elapsedMs ? `${data.elapsedMs.toFixed(1)} ms` : ''}</span>
      </div>

      {editing ? (
        <Modal
          title={`${editing.id ? t('edit') : t('new')} — ${title}`}
          onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('cancel')}</button><button className="btn primary" onClick={save}>{t('save')}</button></>}
        >
          <div className="form-grid">
            {columns.filter((c) => !c.readonly && c.key !== 'id').map((col) => (
              <div className="field" key={col.key}>
                <label>{col.label[lang] || col.label.en}{col.required ? ' *' : ''}</label>
                {col.type === 'select' ? (
                  <select value={form[col.key] ?? ''} onChange={(e) => setForm({ ...form, [col.key]: e.target.value })}>
                    <option value="">—</option>
                    {(col.options || []).map((option) => <option key={option.value} value={option.value}>{option.label[lang] || option.label.en}</option>)}
                  </select>
                ) : col.type === 'boolean' ? (
                  <select value={String(form[col.key] ?? 0)} onChange={(e) => setForm({ ...form, [col.key]: Number(e.target.value) })}>
                    <option value="0">{lang === 'ar' ? 'لا' : 'No'}</option>
                    <option value="1">{lang === 'ar' ? 'نعم' : 'Yes'}</option>
                  </select>
                ) : col.key === 'notes' || col.key === 'address' ? (
                  <textarea rows={2} value={form[col.key] ?? ''} onChange={(e) => setForm({ ...form, [col.key]: e.target.value })} />
                ) : (
                  <input
                    type={col.type === 'date' ? 'date' : col.type === 'money' || col.type === 'number' ? 'number' : 'text'}
                    value={form[col.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [col.key]: e.target.value })}
                  />
                )}
                {errors[col.key] ? <span className="error">{errors[col.key]}</span> : null}
              </div>
            ))}
          </div>
        </Modal>
      ) : null}

      {confirmRow ? (
        <Modal
          title={`${t('delete')} — ${confirmRow.name || confirmRow.number || confirmRow.id}`}
          onClose={() => setConfirmRow(null)}
          footer={<><button className="btn" onClick={() => setConfirmRow(null)}>{t('cancel')}</button><button className="btn danger" onClick={remove}>{t('delete')}</button></>}
        >
          <p className="hint">{lang === 'ar' ? 'الحذف نهائي. الأفضل تعمل نسخة احتياطية الأول.' : 'Deleting is permanent. Take a backup first.'}</p>
        </Modal>
      ) : null}

      {importer ? (
        <Modal
          wide
          title={`${t('import')} — ${importer.file ? importer.file.split(/[\\/]/).pop() : ''}`}
          onClose={() => setImporter(null)}
          footer={
            <>
              <button className="btn" onClick={() => setImporter(null)}>{t('cancel')}</button>
              {importer.step === 1 ? <button className="btn primary" onClick={runPreview}>{t('importPreview')}</button> : null}
              {importer.step === 2 ? <button className="btn primary" onClick={runCommit}>{t('confirmImport')}</button> : null}
            </>
          }
        >
          {importer.step === 1 ? (
            <div>
              <p className="hint">{t('mapColumns')} — {importer.totalRows} {t('rows')} · {importer.sheetName}</p>
              <div className="form-grid">
                {columns.filter((c) => !c.readonly && c.key !== 'id').map((col) => (
                  <div className="field" key={col.key}>
                    <label>{col.label[lang] || col.label.en}</label>
                    <select
                      value={importer.mapping[col.key] ?? -1}
                      onChange={(e) => setImporter((prev) => ({ ...prev, mapping: { ...prev.mapping, [col.key]: Number(e.target.value) } }))}
                    >
                      <option value={-1}>—</option>
                      {importer.headers.map((header, index) => <option key={index} value={index}>{header || `#${index + 1}`}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div className="list" style={{ marginTop: 12 }}>
                {importer.sample.map((row, index) => (
                  <div className="list-row" key={index}>{row.join(' · ')}</div>
                ))}
              </div>
            </div>
          ) : null}

          {importer.step === 2 && importer.preview ? (
            <div>
              <div className="row">
                <span className="pill green">{t('valid')}: {importer.preview.validCount}</span>
                <span className="pill red">{t('errors')}: {importer.preview.errorCount}</span>
                <span className="cell-muted">{importer.preview.totalRows} {t('rows')}</span>
              </div>
              {importer.preview.errors.length ? (
                <div className="list" style={{ marginTop: 12 }}>
                  {importer.preview.errors.slice(0, 12).map((error) => (
                    <div className="list-row" key={error.line}>
                      #{error.line} — {error.errors.map((e) => `${e.field}:${e.code}`).join(', ')}
                    </div>
                  ))}
                </div>
              ) : null}
              <p className="hint">{lang === 'ar' ? 'الصفوف السليمة بس هتتحفظ. الصفوف الغلط تتصلح في الإكسل وتتعاد.' : 'Only valid rows are inserted. Fix the flagged rows in Excel and re-import.'}</p>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}

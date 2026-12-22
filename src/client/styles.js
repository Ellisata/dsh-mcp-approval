import { MONO } from './constants.js'

function toneColor(tone) {
  if (tone === 'success') return 'var(--dsw-alias-state-success-primary)'
  if (tone === 'warn') return 'var(--dsw-alias-state-warn-primary)'
  if (tone === 'error') return 'var(--dsw-alias-state-error-primary)'
  return 'var(--dsw-alias-label-secondary)'
}

function toneDot(tone) {
  if (tone === 'success') return 'var(--dsw-alias-state-success-primary)'
  if (tone === 'warn') return 'var(--dsw-alias-state-warn-primary)'
  if (tone === 'error') return 'var(--dsw-alias-state-error-primary)'
  return 'var(--dsw-alias-state-idle-primary)'
}


function createStyles() {
  const divider = '1px solid var(--dsw-alias-border-l2)'
  const controlBorder = '1px solid var(--dsw-alias-border-l3)'
  const panelBorder = '1px solid var(--dsw-alias-border-l4)'
  const moduleSurface = 'var(--dsw-alias-bg-module-platform)'
  const brandTint = 'color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1))'
  return {
    root: {
      display: 'flex', flexDirection: 'column', gap: '18px', minWidth: 0,
      color: 'var(--dsw-alias-label-primary)', fontSize: '13px', lineHeight: 1.5,
    },
    intro: {
      margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: '13px', lineHeight: 1.55,
    },
    settingsHeader: {
      display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0,
    },
    settingsTitle: {
      margin: 0, fontSize: '16px', lineHeight: '24px', fontWeight: 500,
      color: 'var(--dsw-alias-label-primary)',
    },
    section: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
    sectionHeader: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 },
    heading: {
      margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)',
    },
    sectionMeta: {
      marginLeft: 'auto', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)',
      fontVariantNumeric: 'tabular-nums',
    },
    panel: {
      border: panelBorder, borderRadius: '14px', overflow: 'hidden',
      background: 'var(--dsw-alias-bg-layer-1)', boxShadow: 'var(--dsw-shadow-lv2)',
    },
    serverGrid: {
      display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
      gap: '12px', padding: '14px', background: moduleSurface,
    },
    serverButton: (selected) => ({
      display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'stretch',
      minWidth: 0, padding: '12px 14px', textAlign: 'left', font: 'inherit',
      color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', borderRadius: '12px',
      border: selected ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
      background: selected ? brandTint : 'var(--dsw-alias-bg-base)',
      boxShadow: selected
        ? '0 0 0 1px var(--dsw-alias-brand-primary), var(--dsw-shadow-lv1)'
        : 'var(--dsw-shadow-lv1)',
      transition: 'border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease',
    }),
    serverTop: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 },
    serverDot: (tone) => ({
      width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: toneDot(tone),
      boxShadow: `0 0 0 3px color-mix(in srgb, ${toneColor(tone)} 16%, transparent)`,
    }),
    serverName: {
      minWidth: 0, fontFamily: MONO, fontSize: '13px', fontWeight: 600,
      overflowWrap: 'anywhere',
    },
    selectedBadge: {
      marginLeft: 'auto', flexShrink: 0, padding: '0 8px', borderRadius: '999px',
      border: '1px solid var(--dsw-alias-brand-primary)', background: brandTint,
      color: 'var(--dsw-alias-brand-primary)', fontSize: '11px', lineHeight: '20px',
      fontWeight: 600,
    },
    serverMetaRow: {
      display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
      paddingLeft: '16px', fontSize: '12px',
    },
    serverStatus: (tone) => ({ fontWeight: 500, color: toneColor(tone) }),
    serverTools: { color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' },
    serverSource: { color: 'var(--dsw-alias-label-secondary)', fontSize: '11px' },
    toolbar: {
      display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap',
      padding: '12px 14px', borderBottom: divider, background: moduleSurface,
    },
    searchBox: {
      display: 'flex', gap: '6px', alignItems: 'center', flex: '1 1 240px', minWidth: '180px',
    },
    search: {
      flex: '1 1 auto', minWidth: 0, height: '32px', boxSizing: 'border-box',
      padding: '0 10px', border: controlBorder, borderRadius: '9px',
      background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
      font: 'inherit', fontSize: '13px',
      boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)',
    },
    filters: { display: 'flex', gap: '4px', flexWrap: 'wrap' },
    filter: (active) => ({
      height: '30px', padding: '0 10px',
      border: active ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
      borderRadius: '8px', background: active ? brandTint : 'var(--dsw-alias-bg-base)',
      color: active ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
      font: 'inherit', fontSize: '12px', fontWeight: active ? 600 : 400, cursor: 'pointer',
    }),
    button: (primary, disabled) => ({
      height: '32px', padding: '0 12px', borderRadius: '9px', font: 'inherit', fontSize: '13px',
      border: primary ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
      background: primary ? brandTint : 'var(--dsw-alias-bg-base)',
      color: primary ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-primary)',
      fontWeight: primary ? 600 : 400,
      cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1,
      boxShadow: disabled ? 'none' : 'var(--dsw-shadow-lv1)',
    }),
    count: {
      margin: 0, padding: '10px 14px', color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px', borderBottom: divider,
    },
    list: { maxHeight: '520px', overflowY: 'auto' },
    row: (first) => ({
      display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px',
      borderTop: first ? 'none' : divider,
    }),
    rowMain: { flex: '1 1 220px', minWidth: 0 },
    nameLine: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
    name: {
      fontFamily: MONO, fontSize: '12px', overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)',
    },
    badge: {
      padding: '0 6px', borderRadius: '999px', fontSize: '11px', lineHeight: '18px',
      border: divider, background: moduleSurface, color: 'var(--dsw-alias-label-secondary)',
    },
    description: {
      margin: '2px 0 0', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px',
      lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
      overflow: 'hidden', overflowWrap: 'anywhere',
    },
    rowActions: { display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' },
    linkButton: {
      padding: 0, border: 0, background: 'none', font: 'inherit', fontSize: '12px',
      color: 'var(--dsw-alias-brand-primary)', cursor: 'pointer',
    },
    clearButton: {
      height: '32px', padding: '0 6px', border: 0, background: 'none',
      color: 'var(--dsw-alias-brand-primary)', font: 'inherit', fontSize: '12px',
      cursor: 'pointer', flexShrink: 0,
    },
    stateLabel: (ask) => ({
      display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px',
      color: ask ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
    }),
    switchTrack: (ask, disabled) => ({
      boxSizing: 'border-box', width: '36px', height: '20px', padding: '2px',
      border: '1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)',
      borderRadius: '999px', display: 'inline-flex', alignItems: 'center',
      background: ask ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
      cursor: disabled ? 'default' : 'pointer', flexShrink: 0, opacity: disabled ? 0.5 : 1,
      boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent)',
    }),
    switchThumb: (ask) => ({
      display: 'block', width: '16px', height: '16px', borderRadius: '50%',
      background: 'var(--dsw-alias-bg-base)', transition: 'transform 120ms ease',
      transform: ask ? 'translateX(16px)' : 'translateX(0)',
      boxShadow: '0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent)',
    }),
    dot: (ask) => ({
      width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
      background: ask ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-state-success-primary)',
    }),
    state: {
      padding: '22px 12px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: '13px',
    },
    serverState: {
      padding: '14px 12px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px',
    },
    stateStack: { display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' },
    actionBar: {
      position: 'sticky', top: 0, zIndex: 2, display: 'flex', gap: '8px',
      alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px',
      border: panelBorder, borderRadius: '12px', background: moduleSurface,
      boxShadow: 'var(--dsw-shadow-lv1)',
    },
    status: (error) => ({
      fontSize: '12px', color: error ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-secondary)',
      minHeight: '18px',
    }),
    spacer: { flex: 1 },
    details: {
      border: panelBorder, borderRadius: '12px', padding: '12px 14px',
      background: 'var(--dsw-alias-bg-layer-1)', boxShadow: 'var(--dsw-shadow-lv1)',
    },
    summary: { cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
    field: { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '10px' },
    fieldLabel: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)' },
    hint: { margin: '0 0 2px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
    textarea: {
      boxSizing: 'border-box', width: '100%', padding: '8px 10px', resize: 'vertical',
      border: controlBorder, borderRadius: '9px', background: 'var(--dsw-alias-bg-base)',
      color: 'var(--dsw-alias-label-primary)', fontFamily: MONO,
      fontSize: '12px', lineHeight: 1.5,
      boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)',
    },
  }
}

export const styles = createStyles()

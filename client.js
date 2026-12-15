window.__ModuleLoader__.load({
  id: 'games-rea',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useMemo, useCallback } = React

    const API_PREFIX = '/plugins/games-rea/api'
    const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 * 1024
    const STEP_LABELS = ['导入', '检查', '拆包', '生成', '完成']
    const STATUS = {
      queued: { label: '排队中', tone: 'queued' },
      running: { label: '进行中', tone: 'running' },
      success: { label: '已完成', tone: 'success' },
      failed: { label: '失败', tone: 'failed' },
      cancelled: { label: '已取消', tone: 'cancelled' },
    }
    const DOC_ICON_NAMES = { play: 'play', users: 'users', gift: 'gift', spark: 'spark' }

    const ICON_DEFS = {
      upload: [
        ['path', { d: 'M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5' }],
        ['path', { d: 'M5 15.5A4.5 4.5 0 0 1 9.5 11h.8A6 6 0 0 1 21 13.4a4 4 0 0 1-3.3 4.1H6.5' }],
      ],
      link: [
        ['path', { d: 'M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1' }],
        ['path', { d: 'M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1' }],
      ],
      folder: [['path', { d: 'M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.2h8.5A1.5 1.5 0 0 1 21 9.7v7.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-10Z' }]],
      history: [
        ['path', { d: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1' }],
        ['path', { d: 'M3.5 5v4h4' }],
        ['path', { d: 'M12 7.5V12l3 2' }],
      ],
      refresh: [
        ['path', { d: 'M20 7v5h-5' }],
        ['path', { d: 'M4 17v-5h5' }],
        ['path', { d: 'M6.1 8.5A7 7 0 0 1 19 9l1 3M5 12l-1 3a7 7 0 0 0 12.9.5' }],
      ],
      x: [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
      trash: [['path', { d: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5' }]],
      check: [['path', { d: 'm5 12.5 4.5 4.5L19.5 6.5' }]],
      play: [['path', { d: 'M7.5 4.8v14.4L20 12 7.5 4.8Z' }]],
      gift: [
        ['path', { d: 'M4 10h16v3H4zM5 13v6.5h14V13M12 10v9.5' }],
        ['path', { d: 'M12 10c-1-3-2.8-4.5-4.8-3.7-1.8.8-1.5 3.7 4.8 3.7Zm0 0c1-3 2.8-4.5 4.8-3.7 1.8.8 1.5 3.7-4.8 3.7Z' }],
      ],
      spark: [
        ['path', { d: 'm12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z' }],
        ['path', { d: 'm18.5 16 .7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z' }],
      ],
      users: [
        ['circle', { cx: 9, cy: 8, r: 3 }],
        ['path', { d: 'M3.5 19.5c.5-3.2 2.4-5 5.5-5s5 1.8 5.5 5' }],
        ['path', { d: 'M16 5.5a3 3 0 0 1 0 5.8M17.5 15c1.7.6 2.7 2.1 3 4.5' }],
      ],
      warning: [
        ['path', { d: 'M12 4 21 20H3L12 4Z' }],
        ['path', { d: 'M12 10v4.5M12 17.2v.3' }],
      ],
      info: [
        ['circle', { cx: 12, cy: 12, r: 9 }],
        ['path', { d: 'M12 11v5M12 7.5v.4' }],
      ],
      file: [
        ['path', { d: 'M6 3.5h8l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z' }],
        ['path', { d: 'M14 3.5V8h4M8 12h7M8 15.5h7' }],
      ],
      external: [
        ['path', { d: 'M14 4h6v6M20 4l-9 9' }],
        ['path', { d: 'M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4' }],
      ],
      clock: [
        ['circle', { cx: 12, cy: 12, r: 9 }],
        ['path', { d: 'M12 7v5l3.5 2' }],
      ],
      arrowRight: [['path', { d: 'M4 12h15m0 0-5-5m5 5-5 5' }]],
      terminal: [['path', { d: 'M4 6h16v12H4zM7 10l2.5 2L7 14M12 14.5h5' }]],
      download: [['path', { d: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4.5 20h15' }]],
      shield: [
        ['path', { d: 'M12 3 20 6v6c0 4.4-3.1 7.4-8 9-4.9-1.6-8-4.6-8-9V6l8-3Z' }],
        ['path', { d: 'm8.5 12 2.3 2.3 4.7-4.7' }],
      ],
      chevron: [['path', { d: 'm7 10 5 5 5-5' }]],
    }

    function Icon({ name, size = 18 }) {
      const defs = ICON_DEFS[name] || []
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false', style: { display: 'block', flex: 'none' } },
        defs.map(([tag, props], index) => h(tag, { ...props, key: index })),
      )
    }

    /** Keep Tab inside a modal and give an un-focused dialog a sensible first stop. */
    function useFocusTrap(ref) {
      useEffect(() => {
        const root = ref.current
        if (!root) return undefined
        const getFocusable = () => [...root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
          .filter(element => element.getClientRects().length > 0)
        const timer = window.setTimeout(() => {
          if (!root.contains(document.activeElement)) getFocusable()[0]?.focus()
        }, 30)
        function onKeyDown(event) {
          if (event.key !== 'Tab') return
          const items = getFocusable()
          if (!items.length) { event.preventDefault(); return }
          const first = items[0]
          const last = items[items.length - 1]
          if (event.shiftKey) {
            if (document.activeElement === first || !root.contains(document.activeElement)) { event.preventDefault(); last.focus() }
          } else if (document.activeElement === last || !root.contains(document.activeElement)) {
            event.preventDefault(); first.focus()
          }
        }
        root.addEventListener('keydown', onKeyDown)
        return () => { window.clearTimeout(timer); root.removeEventListener('keydown', onKeyDown) }
      }, [ref])
    }

    function GameReaMark({ size = 36, active = false }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': 'true', focusable: 'false',
        style: { display: 'block', color: active ? 'var(--dsw-alias-brand-primary)' : 'currentColor' },
      },
      h('path', { d: 'M10.2 13.4h15.6c2.8 0 4.7 2.2 5.2 5l1 4.9c.5 2.4-2.4 3.6-4.1 1.8l-2-2.2H10.1l-2 2.2c-1.7 1.8-4.6.6-4.1-1.8l1-4.9c.5-2.8 2.4-5 5.2-5Z', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' }),
      h('path', { d: 'M11 17.4v4.9M8.55 19.85h4.9', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
      h('circle', { cx: 23.2, cy: 18.9, r: 1.2, fill: 'currentColor' }),
      h('circle', { cx: 26.1, cy: 21.2, r: 1.2, fill: 'currentColor' }),
      h('path', { d: 'M18 9.2V4.1m0 0-2.3 2.3M18 4.1l2.3 2.3', fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    const CSS = `
      .gra-page, .gra-page * { box-sizing: border-box; }
      .gra-page { display: flex; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); font-size: 14px; line-height: 1.55; }
      .gra-scroll { flex: 1; min-width: 0; min-height: 0; overflow: auto; scrollbar-gutter: stable; }
      .gra-content { width: 100%; max-width: 1080px; margin: 0 auto; padding: 0 clamp(20px, 4vw, 44px) 56px; display: flex; flex-direction: column; gap: 16px; }
      .gra-page button { font-family: inherit; }
      .gra-page button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .gra-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 34px; padding: 0 12px; border: 1px solid transparent; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 1.2; cursor: pointer; transition: background .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease, transform .16s ease; white-space: nowrap; }
      .gra-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
      .gra-btn:active:not(:disabled) { transform: translateY(1px); }
      .gra-btn:disabled { opacity: .5; cursor: not-allowed; }
      .gra-btn-primary { min-height: 42px; padding: 0 22px; border-radius: 12px; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); font-weight: 650; box-shadow: 0 8px 20px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
      .gra-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-brand-primary); filter: brightness(1.06); }
      .gra-btn-secondary { border-color: var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
      .gra-btn-secondary:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); }
      .gra-btn-ghost { color: var(--dsw-alias-label-secondary); }
      .gra-btn-ghost:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
      .gra-btn-sm { min-height: 28px; padding: 0 9px; border-radius: 8px; font-size: 12px; }
      .gra-btn-danger { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 26%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 5%, transparent); }
      .gra-icon-btn { width: 32px; height: 32px; min-height: 32px; padding: 0; border-radius: 9px; flex: none; }
      .gra-badge { display: inline-flex; min-width: 20px; height: 20px; padding: 0 6px; align-items: center; justify-content: center; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 650; font-variant-numeric: tabular-nums; }
      .gra-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 16px; padding-top: calc(26px + var(--dsh-frame-top-clearance, 0px)); }
      .gra-identity { display: flex; align-items: center; gap: 14px; min-width: 0; }
      .gra-mark { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); }
      .gra-eyebrow { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 10px; font-weight: 650; letter-spacing: .14em; line-height: 1.4; }
      .gra-title { margin: 2px 0 0; font-size: 22px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; }
      .gra-subtitle { margin: 4px 0 0; max-width: 620px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.55; }
      .gra-head-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; flex: none; }
      .gra-alert { display: flex; gap: 9px; align-items: flex-start; padding: 11px 13px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 24%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 1.55; }
      .gra-alert-info { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); }
      .gra-alert strong { flex: none; }
      .gra-feature-band { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 15px; background: linear-gradient(120deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 48%, color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-1))); }
      .gra-feature { display: flex; gap: 10px; align-items: flex-start; padding: 13px 17px; min-width: 0; }
      .gra-feature + .gra-feature { border-left: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 76%, transparent); }
      .gra-feature-icon { margin-top: 2px; color: var(--dsw-alias-brand-primary); flex: none; }
      .gra-feature strong { display: block; font-size: 13px; font-weight: 600; line-height: 1.4; }
      .gra-feature span { display: block; margin-top: 1px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.45; }
      .gra-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; background: var(--dsw-alias-bg-layer-1); }
      .gra-form-card { display: flex; flex-direction: column; gap: 21px; padding: clamp(18px, 3vw, 27px); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent); }
      .gra-card-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .gra-kicker { margin: 0; color: var(--dsw-alias-brand-primary); font-size: 10px; font-weight: 650; letter-spacing: .14em; line-height: 1.4; }
      .gra-card-title { margin: 4px 0 0; font-size: 18px; font-weight: 600; line-height: 1.4; }
      .gra-ready-pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary) 24%, transparent); border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent); color: var(--dsw-alias-state-success-primary); font-size: 11.5px; line-height: 1.4; white-space: nowrap; }
      .gra-ready-pill::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
      .gra-ready-pill.is-off { border-color: var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
      .gra-field { display: flex; flex-direction: column; gap: 11px; min-width: 0; }
      .gra-field + .gra-field { padding-top: 20px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .gra-field-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 14px; }
      .gra-field-title { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 14px; font-weight: 600; line-height: 1.5; }
      .gra-field-num { display: inline-flex; align-items: center; justify-content: center; padding: 2px 6px; border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); color: var(--dsw-alias-brand-primary); font-size: 10.5px; font-weight: 700; line-height: 1.4; letter-spacing: .05em; }
      .gra-field-desc { margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .gra-field-aside { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .gra-text-link { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; font-size: 12px; line-height: 1.5; cursor: pointer; }
      .gra-text-link:hover { text-decoration: underline; text-underline-offset: 3px; }
      .gra-text-link:disabled { color: var(--dsw-alias-state-idle-primary); cursor: not-allowed; text-decoration: none; }
      .gra-source-tabs { display: inline-flex; align-self: flex-start; gap: 3px; padding: 3px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
      .gra-source-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12.5px; cursor: pointer; }
      .gra-source-tab:hover { color: var(--dsw-alias-label-primary); }
      .gra-source-tab.is-on { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
      .gra-source-tab:disabled { opacity: .5; cursor: not-allowed; }
      .gra-upload-wrap { min-width: 0; }
      .gra-dropzone { display: flex; width: 100%; align-items: center; gap: 13px; padding: 20px 18px; border: 1px dashed color-mix(in srgb, var(--dsw-alias-label-secondary) 36%, transparent); border-radius: 13px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 2.5%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; transition: border-color .16s ease, background .16s ease; }
      .gra-dropzone:hover, .gra-dropzone.is-drag { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-2)); }
      .gra-dropzone:disabled { opacity: .6; cursor: not-allowed; }
      .gra-drop-icon { display: grid; place-items: center; width: 42px; height: 42px; flex: none; border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); }
      .gra-drop-copy { min-width: 0; }
      .gra-drop-title { display: block; font-size: 13px; font-weight: 550; line-height: 1.45; }
      .gra-drop-hint { display: block; margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.45; }
      .gra-file-card { display: flex; flex-wrap: wrap; align-items: center; gap: 11px; padding: 11px 13px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 13px; background: var(--dsw-alias-bg-layer-2); }
      .gra-kind-badge { display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; flex: none; border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); font-size: 10px; font-weight: 700; letter-spacing: .03em; }
      .gra-file-copy { flex: 1 1 180px; min-width: 0; }
      .gra-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 550; }
      .gra-file-meta { margin-top: 1px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .gra-upload-progress { width: 100%; flex-basis: 100%; display: flex; flex-direction: column; gap: 5px; }
      .gra-mini-track { height: 4px; overflow: hidden; border-radius: 99px; background: var(--dsw-alias-border-l1); }
      .gra-mini-fill { display: block; height: 100%; border-radius: inherit; background: var(--dsw-alias-brand-primary); transition: width .25s ease; }
      .gra-upload-state { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary); font-size: 12px; white-space: nowrap; }
      .gra-upload-state.is-ready { color: var(--dsw-alias-state-success-primary); }
      .gra-upload-state.is-error { color: var(--dsw-alias-state-error-primary); }
      .gra-input-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
      .gra-input-wrap { display: flex; align-items: center; gap: 8px; flex: 1 1 260px; min-width: 0; height: 43px; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 11px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); transition: border-color .16s ease, box-shadow .16s ease; }
      .gra-input-wrap:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, transparent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent); }
      .gra-input { flex: 1; min-width: 0; padding: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 1.5; }
      .gra-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .78; }
      .gra-input:disabled { opacity: .5; }
      .gra-hint { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
      .gra-type-groups { display: flex; flex-direction: column; gap: 11px; }
      .gra-type-group { display: flex; flex-direction: column; gap: 6px; }
      .gra-type-group-label { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; letter-spacing: .05em; }
      .gra-type-group-label::after { content: ""; flex: 1; height: 1px; background: color-mix(in srgb, var(--dsw-alias-border-l1) 68%, transparent); }
      .gra-type-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(136px, 1fr)); gap: 7px; }
      .gra-type-chip { display: flex; align-items: center; gap: 7px; min-width: 0; min-height: 36px; padding: 5px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; line-height: 1.3; text-align: left; cursor: pointer; transition: background .16s ease, border-color .16s ease; }
      .gra-type-chip:hover { background: var(--dsw-alias-bg-layer-2); }
      .gra-type-chip.is-selected { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
      .gra-type-glyph { display: grid; place-items: center; width: 23px; height: 23px; flex: none; border-radius: 7px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 10px; font-weight: 700; }
      .gra-type-chip.is-selected .gra-type-glyph { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
      .gra-type-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .gra-doc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
      .gra-doc-option { display: flex; align-items: flex-start; gap: 8px; min-width: 0; padding: 11px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; transition: background .16s ease, border-color .16s ease; }
      .gra-doc-option:hover { background: var(--dsw-alias-bg-layer-2); }
      .gra-doc-option.is-on { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 44%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1)); }
      .gra-check { display: grid; place-items: center; width: 18px; height: 18px; flex: none; margin-top: 1px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); color: transparent; }
      .gra-doc-option.is-on .gra-check { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
      .gra-doc-icon { display: grid; place-items: center; width: 28px; height: 28px; flex: none; border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-brand-primary); }
      .gra-doc-copy { min-width: 0; }
      .gra-doc-title { display: block; font-size: 13px; font-weight: 550; line-height: 1.45; }
      .gra-doc-hint { display: block; margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.45; }
      .gra-doc-skill { display: block; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; color: var(--dsw-alias-label-secondary); font: 10px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: nowrap; opacity: .85; }
      .gra-start-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 20px; padding-top: 2px; }
      .gra-start-summary { min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.65; }
      .gra-start-summary strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
      .gra-start-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .gra-form-error { margin: 0; }
      .gra-task-card { display: flex; flex-direction: column; gap: 17px; padding: clamp(18px, 3vw, 26px); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-border-l1)); box-shadow: 0 10px 28px color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent); }
      .gra-task-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .gra-task-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
      .gra-task-title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
      .gra-task-sub { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
      .gra-meta-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
      .gra-chip { display: inline-flex; align-items: center; min-height: 22px; padding: 2px 7px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.3; white-space: nowrap; }
      .gra-chip-button { cursor: pointer; font-family: inherit; }
      .gra-chip-button:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent); color: var(--dsw-alias-brand-primary); }
      .gra-status-pill { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 5px 10px; border: 1px solid transparent; border-radius: 999px; font-size: 12px; font-weight: 550; line-height: 1.4; white-space: nowrap; }
      .gra-status-pill::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
      .gra-status-running, .gra-status-queued { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); color: var(--dsw-alias-brand-primary); }
      .gra-status-success { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 24%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, transparent); color: var(--dsw-alias-state-success-primary); }
      .gra-status-failed { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 24%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); color: var(--dsw-alias-state-error-primary); }
      .gra-status-cancelled { border-color: var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
      .gra-progress-block { display: flex; flex-direction: column; gap: 0; }
      .gra-progress-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 14px; }
      .gra-stage-label { font-size: 13px; font-weight: 600; line-height: 1.5; }
      .gra-progress-num { color: var(--dsw-alias-brand-primary); font-size: 28px; font-weight: 650; line-height: 1; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
      .gra-progress-pct { margin-left: 2px; font-size: 13px; font-weight: 500; letter-spacing: 0; }
      .gra-progress-track { height: 10px; margin-top: 9px; overflow: hidden; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); }
      .gra-progress-fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 74%, var(--dsw-alias-state-success-primary)), var(--dsw-alias-brand-primary)); transition: width .35s ease; }
      .gra-progress-detail { min-height: 18px; margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
      .gra-stepper { display: flex; flex-wrap: wrap; gap: 7px 11px; }
      .gra-step { display: flex; align-items: center; gap: 6px; flex: 1 1 110px; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.4; }
      .gra-step-dot { display: grid; place-items: center; width: 21px; height: 21px; flex: none; border: 1px solid var(--dsw-alias-border-l2); border-radius: 50%; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: 10px; font-weight: 650; }
      .gra-step-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .gra-step.is-active { color: var(--dsw-alias-label-primary); font-weight: 600; }
      .gra-step.is-active .gra-step-dot { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); }
      .gra-step.is-done .gra-step-dot { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 38%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-success-primary); }
      .gra-step.is-stopped { color: var(--dsw-alias-state-error-primary); }
      .gra-step.is-stopped .gra-step-dot { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-error-primary); }
      .gra-proc-row { display: flex; align-items: flex-start; gap: 8px; padding: 9px 11px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .gra-proc-dot { width: 7px; height: 7px; flex: none; margin-top: 5px; border-radius: 50%; background: var(--dsw-alias-label-secondary); opacity: .55; }
      .gra-proc-dot.is-live { background: var(--dsw-alias-state-success-primary); opacity: 1; animation: graPulse 1.5s ease-in-out infinite; }
      .gra-proc-copy { min-width: 0; flex: 1; }
      .gra-proc-main { font-weight: 500; color: var(--dsw-alias-label-primary); }
      .gra-proc-command { display: block; overflow: hidden; margin-top: 2px; color: var(--dsw-alias-label-secondary); font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }
      .gra-log-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; }
      .gra-log-title { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }
      .gra-log-sub { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .gra-log { max-height: 252px; overflow: auto; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 11px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); font: 11.5px/1.65 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
      .gra-log-line { display: block; min-height: 19px; overflow-wrap: anywhere; white-space: pre-wrap; }
      .gra-log-ts { color: var(--dsw-alias-label-secondary); opacity: .64; }
      .gra-log-cmd { color: var(--dsw-alias-brand-primary); }
      .gra-log-ok { color: var(--dsw-alias-state-success-primary); }
      .gra-log-warn { color: var(--dsw-alias-state-warn-primary); }
      .gra-log-error { color: var(--dsw-alias-state-error-primary); }
      .gra-log-info { color: var(--dsw-alias-label-secondary); }
      .gra-result { display: flex; flex-direction: column; gap: 11px; padding-top: 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .gra-result-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 12px; }
      .gra-result-title { margin: 0; font-size: 14px; font-weight: 600; }
      .gra-result-note { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .gra-stat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .gra-stat { padding: 9px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); min-width: 0; }
      .gra-stat-value { display: block; font-size: 16px; font-weight: 650; line-height: 1.4; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .gra-stat-label { display: block; margin-top: 1px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.4; }
      .gra-result-docs { display: grid; gap: 7px; }
      .gra-doc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 9px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
      .gra-doc-row-icon { display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: 7px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); }
      .gra-doc-row-copy { flex: 1 1 180px; min-width: 0; }
      .gra-doc-row-title { font-size: 12.5px; font-weight: 550; line-height: 1.4; }
      .gra-doc-row-meta { margin-top: 1px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.4; overflow-wrap: anywhere; }
      .gra-result-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .gra-task-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
      .gra-task-foot-note { color: var(--dsw-alias-label-secondary); font-size: 11.5px; overflow-wrap: anywhere; }
      .gra-error-box { display: flex; flex-direction: column; gap: 4px; padding: 11px 13px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 24%, transparent); border-radius: 11px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-error-primary); font-size: 12.5px; line-height: 1.55; overflow-wrap: anywhere; }
      .gra-error-box strong { font-weight: 600; }
      .gra-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; justify-content: flex-end; background: color-mix(in srgb, var(--dsw-alias-bg-base) 78%, transparent); backdrop-filter: blur(3px); }
      .gra-overlay.is-center { align-items: center; justify-content: center; padding: 24px; }
      .gra-drawer { display: flex; flex-direction: column; width: min(470px, 100vw); height: 100%; border-left: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); box-shadow: -18px 0 48px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
      .gra-drawer-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 22px 20px 15px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
      .gra-drawer-title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.4; }
      .gra-drawer-desc { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .gra-drawer-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px 22px; display: flex; flex-direction: column; gap: 9px; }
      .gra-drawer-foot { padding: 12px 18px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
      .gra-history-item { display: flex; flex-direction: column; gap: 6px; }
      .gra-history-row { display: flex; align-items: flex-start; gap: 6px; width: 100%; padding: 12px 8px 12px 13px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); text-align: left; transition: border-color .16s ease, background .16s ease; }
      .gra-history-row:hover { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); }
      .gra-history-row[aria-current="true"] { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-1)); }
      .gra-history-main { display: flex; flex: 1; flex-direction: column; gap: 7px; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .gra-history-delete { flex: none; width: 28px; height: 28px; min-height: 28px; padding: 0; margin-top: -2px; border-radius: 8px; color: var(--dsw-alias-label-secondary); }
      .gra-history-delete:hover:not(:disabled) { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent); }
      .gra-history-confirm { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 26%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 5%, var(--dsw-alias-bg-layer-1)); }
      .gra-history-confirm-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
      .gra-history-confirm-text strong { color: var(--dsw-alias-label-primary); font-size: 12.5px; font-weight: 600; }
      .gra-history-confirm-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
      .gra-history-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .gra-history-name { min-width: 0; overflow-wrap: anywhere; font-size: 13.5px; font-weight: 600; line-height: 1.45; }
      .gra-history-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 8px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.45; }
      .gra-history-path { overflow: hidden; color: var(--dsw-alias-label-secondary); font: 10.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
      .gra-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 56px 24px; color: var(--dsw-alias-label-secondary); text-align: center; }
      .gra-empty-icon { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); }
      .gra-empty strong { color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 600; }
      .gra-empty p { margin: 0; max-width: 310px; font-size: 12px; line-height: 1.6; }
      .gra-modal { width: min(570px, 100%); max-height: calc(100vh - 48px); overflow: auto; padding: 22px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--dsw-alias-bg-layer-1); box-shadow: 0 24px 70px color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent); }
      .gra-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 4px; }
      .gra-modal-title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.4; }
      .gra-modal-desc { margin: 5px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
      .gra-update-stack { display: flex; flex-direction: column; gap: 11px; margin-top: 17px; }
      .gra-update-card { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 13px; background: var(--dsw-alias-bg-layer-2); }
      .gra-update-card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
      .gra-update-name { display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 600; }
      .gra-version-pill { display: inline-flex; align-items: center; padding: 3px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
      .gra-update-body { display: flex; flex-direction: column; gap: 8px; }
      .gra-update-line { display: flex; flex-wrap: wrap; align-items: center; gap: 7px 9px; font-size: 12.5px; line-height: 1.5; color: var(--dsw-alias-label-primary); }
      .gra-update-muted { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
      .gra-update-ok { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-state-success-primary); font-size: 12.5px; }
      .gra-update-arrow { color: var(--dsw-alias-label-secondary); }
      .gra-update-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .gra-update-progress { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-brand-primary); font-size: 12px; line-height: 1.5; }
      .gra-plugin-update-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
      .gra-boot { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 40px; text-align: center; }
      .gra-boot-title { font-size: 15px; font-weight: 550; color: var(--dsw-alias-label-primary); }
      .gra-boot-sub { max-width: 420px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }
      .gra-spinner { display: inline-block; width: 14px; height: 14px; flex: none; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: graSpin .8s linear infinite; }
      .gra-spinner.gra-spinner-lg { width: 24px; height: 24px; border-width: 2.5px; color: var(--dsw-alias-brand-primary); }
      .gra-sample-line { margin: 0; padding-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
      @keyframes graSpin { to { transform: rotate(360deg); } }
      @keyframes graPulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
      @media (max-width: 780px) {
        .gra-feature-band { grid-template-columns: 1fr; }
        .gra-feature + .gra-feature { border-left: 0; border-top: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 76%, transparent); }
        .gra-head-actions { justify-content: flex-start; }
        .gra-doc-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 520px) {
        .gra-content { padding-inline: 16px; }
        .gra-type-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .gra-stat-grid { grid-template-columns: 1fr; }
        .gra-modal { padding: 18px; }
        .gra-start-actions { width: 100%; }
        .gra-start-actions .gra-btn-primary { flex: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        .gra-page *, .gra-page *::before, .gra-page *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
      }
    `

    function formatBytes(value) {
      const n = Number(value) || 0
      if (n < 1024) return `${n} B`
      const units = ['KB', 'MB', 'GB', 'TB']
      let v = n
      let i = -1
      do { v /= 1024; i += 1 } while (v >= 1024 && i < units.length - 1)
      return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`
    }

    function formatClock(iso) {
      if (!iso) return ''
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ''
      return d.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }

    function formatWhen(iso) {
      if (!iso) return ''
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ''
      return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    }

    function formatDuration(ms) {
      const n = Number(ms) || 0
      if (n < 1000) return `${n} 毫秒`
      if (n < 60000) return `${(n / 1000).toFixed(1)} 秒`
      return `${Math.floor(n / 60000)} 分 ${Math.round((n % 60000) / 1000)} 秒`
    }

    function formatKind(kind) {
      return kind === 'apk' ? 'APK' : kind === 'ipa' ? 'IPA' : '游戏包'
    }

    function statusOf(task) {
      return STATUS[task?.status] || { label: task?.status || '未知', tone: 'cancelled' }
    }

    function StatusPill({ task }) {
      const info = statusOf(task)
      return h('span', { className: `gra-status-pill gra-status-${info.tone}` }, info.label)
    }

    function KindBadge({ kind }) {
      return h('span', { className: 'gra-kind-badge' }, formatKind(kind))
    }

    async function apiRequest(path, init = {}) {
      const headers = new Headers(init.headers || {})
      if (typeof init.body === 'string' && !headers.has('content-type')) headers.set('content-type', 'application/json')
      let response
      try {
        response = await fetch(API_PREFIX + path, { ...init, credentials: 'same-origin', headers })
      } catch (error) {
        const wrapped = new Error('无法连接游戏REA后台，请确认 DSH 仍在运行。')
        wrapped.cause = error
        throw wrapped
      }
      let data = null
      const text = await response.text().catch(() => '')
      try { data = text ? JSON.parse(text) : null } catch { data = null }
      if (!response.ok || data?.ok === false) {
        const error = new Error(data?.error?.message || (response.status === 403 ? '当前页面没有访问游戏REA后台的权限，请重新打开 DSH。' : `请求失败（HTTP ${response.status}）。`))
        error.code = data?.error?.code || 'request_failed'
        error.status = response.status
        throw error
      }
      return data
    }

    function DocToolbar() {
      return null
    }

    function FieldHead({ num, title, desc, aside }) {
      return h('div', { className: 'gra-field-head' },
        h('div', null,
          h('h3', { className: 'gra-field-title' }, h('span', { className: 'gra-field-num' }, num), title),
          desc ? h('p', { className: 'gra-field-desc' }, desc) : null,
        ),
        aside ? h('div', { className: 'gra-field-aside' }, aside) : null,
      )
    }

    function updateTaskInList(list, task) {
      return list.map(item => (item.id === task.id ? task : item))
    }

    function GamesReaPage({ pluginCtx }) {
      const ctx = pluginCtx
      const [boot, setBoot] = useState('loading')
      const [bootError, setBootError] = useState('')
      const [data, setData] = useState(null)
      const [selectedTypeIds, setSelectedTypeIds] = useState([])
      const [selectedDocs, setSelectedDocs] = useState([])
      const [saveDir, setSaveDir] = useState('')
      const [sourceMode, setSourceMode] = useState('file')
      const [upload, setUpload] = useState(null)
      const [url, setUrl] = useState('')
      const [dragging, setDragging] = useState(false)
      const [formError, setFormError] = useState('')
      const [starting, setStarting] = useState(false)
      const [activeTaskId, setActiveTaskId] = useState(null)
      const [currentTask, setCurrentTask] = useState(null)
      const [pollError, setPollError] = useState('')
      const [historyOpen, setHistoryOpen] = useState(false)
      const [updatesOpen, setUpdatesOpen] = useState(false)
      const fileInputRef = useRef(null)
      const uploadXhrRef = useRef(null)
      const panelRef = useRef(null)
      const bootRef = useRef(false)
      const historyTriggerRef = useRef(null)
      const updateTriggerRef = useRef(null)
      const lastTerminalRef = useRef('')

      const bootstrap = useCallback(async () => {
        setBoot('loading')
        setBootError('')
        try {
          const state = await apiRequest('/state')
          setData(state)
          setSelectedDocs(state.docs.map(doc => doc.key))
          setSaveDir(state.defaultSaveDir || '')
          setActiveTaskId(state.activeTaskId || null)
          setBoot('ready')
        } catch (error) {
          setBootError(error.message || '无法加载游戏REA。')
          setBoot('error')
        }
      }, [])

      useEffect(() => {
        if (bootRef.current) return
        bootRef.current = true
        void bootstrap()
      }, [bootstrap])

      useEffect(() => () => {
        if (uploadXhrRef.current) { try { uploadXhrRef.current.abort() } catch { /* noop */ } }
      }, [])

      const refreshState = useCallback(async () => {
        try {
          const state = await apiRequest('/state')
          setData(state)
          return state
        } catch { return null }
      }, [])

      const closeHistory = useCallback(() => {
        setHistoryOpen(false)
        window.setTimeout(() => historyTriggerRef.current?.focus(), 0)
      }, [])

      const closeUpdates = useCallback(() => {
        setUpdatesOpen(false)
        window.setTimeout(() => updateTriggerRef.current?.focus(), 0)
      }, [])

      useEffect(() => {
        if (!activeTaskId) { setCurrentTask(null); setPollError(''); return undefined }
        let cancelled = false
        let timer = null
        async function tick() {
          try {
            const result = await apiRequest(`/tasks/${activeTaskId}`)
            if (cancelled) return
            setCurrentTask(result.task)
            setPollError('')
            setData(prev => prev ? { ...prev, tasks: prev.tasks.map(item => (item.id === result.task.id ? result.task : item)) } : prev)
            if (result.task.status === 'queued' || result.task.status === 'running') {
              timer = window.setTimeout(() => { void tick() }, 650)
            } else {
              void refreshState()
            }
            // Avoid keeping a stale summary object: tasks displayed in the
            // history drawer are refreshed from the Host on the next state read.
          } catch (error) {
            if (cancelled) return
            setPollError(error.message || '读取任务状态失败。')
            if (error.status !== 404) timer = window.setTimeout(() => { void tick() }, 1300)
          }
        }
        void tick()
        return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
      }, [activeTaskId, refreshState])

      useEffect(() => {
        if (!historyOpen && !updatesOpen) return undefined
        function onKey(event) {
          if (event.key === 'Escape') {
            if (updatesOpen) closeUpdates()
            else closeHistory()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [historyOpen, updatesOpen, closeHistory, closeUpdates])

      const groupedTypes = useMemo(() => {
        if (!data) return []
        return data.gameTypeGroups.map(group => ({ group, types: data.gameTypes.filter(type => type.group === group) })).filter(item => item.types.length)
      }, [data])
      const selectedTypeLabels = selectedTypeIds
        .map(typeId => data?.gameTypes.find(type => type.id === typeId)?.label)
        .filter(Boolean)
      const liveTaskSummary = (data?.tasks || []).find(task => task.status === 'queued' || task.status === 'running') ?? null
      const viewingLiveTask = Boolean(currentTask && (currentTask.status === 'queued' || currentTask.status === 'running'))
      const anyLive = Boolean(liveTaskSummary || viewingLiveTask)
      let urlIsValid = false
      if (sourceMode === 'url') {
        try {
          const parsed = new URL(url.trim())
          urlIsValid = parsed.protocol === 'http:' || parsed.protocol === 'https:'
        } catch { urlIsValid = false }
      }
      const sourceReady = sourceMode === 'file' ? upload?.status === 'ready' : urlIsValid
      const engineReady = Boolean(data?.engine?.ready)
      const missing = []
      if (!sourceReady) missing.push(sourceMode === 'file' ? '游戏包' : '有效的 http(s) 游戏包 URL')
      if (!selectedTypeIds.length) missing.push('至少一个游戏类型')
      if (!selectedDocs.length) missing.push('至少一份说明文件')
      if (!saveDir.trim()) missing.push('保存路径')
      if (data && !engineReady) missing.push('REA 内核就绪')
      const canStart = Boolean(data) && sourceReady && selectedTypeIds.length > 0 && selectedDocs.length > 0 && Boolean(saveDir.trim()) && engineReady && !anyLive && !starting

      // If the operator opens an older record while a live task is still running,
      // keep the history source fresh until that task reaches a terminal state.
      useEffect(() => {
        if (!liveTaskSummary || viewingLiveTask) return undefined
        let cancelled = false
        let timer = null
        async function tick() {
          const next = await refreshState()
          if (cancelled) return
          if (!next || next.tasks.some(task => task.status === 'queued' || task.status === 'running')) {
            timer = window.setTimeout(() => { void tick() }, 1000)
          }
        }
        timer = window.setTimeout(() => { void tick() }, 500)
        return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
      }, [liveTaskSummary?.id, viewingLiveTask, refreshState])

      // Completion should reveal the result and its primary folder action, not
      // leave them below a long, already-read log.
      useEffect(() => {
        if (!currentTask || !['success', 'failed', 'cancelled'].includes(currentTask.status)) return undefined
        const marker = `${currentTask.id}:${currentTask.status}`
        if (lastTerminalRef.current === marker) return undefined
        lastTerminalRef.current = marker
        const timer = window.setTimeout(() => {
          const root = panelRef.current
          if (!root) return
          const target = currentTask.status === 'success'
            ? root.querySelector('.gra-result')
            : root.querySelector('.gra-error-box') || root.querySelector('.gra-result-actions')
          target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 140)
        return () => window.clearTimeout(timer)
      }, [currentTask?.id, currentTask?.status])

      function scrollToPanel() {
        window.setTimeout(() => { panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, 90)
      }

      function startUpload(file) {
        if (!file) return
        const lower = file.name.toLowerCase()
        if (!lower.endsWith('.apk') && !lower.endsWith('.ipa')) {
          setUpload({ name: file.name, size: file.size, kind: '', status: 'error', progress: 0, error: '仅支持 .apk 或 .ipa 游戏包。' })
          return
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          setUpload({ name: file.name, size: file.size, kind: lower.endsWith('.apk') ? 'apk' : 'ipa', status: 'error', progress: 0, error: `文件超过 8 GB 上限。` })
          return
        }
        if (uploadXhrRef.current) { try { uploadXhrRef.current.abort() } catch { /* noop */ } }
        const kind = lower.endsWith('.apk') ? 'apk' : 'ipa'
        setFormError('')
        setUpload({ name: file.name, size: file.size, kind, status: 'uploading', progress: 0 })
        const xhr = new XMLHttpRequest()
        uploadXhrRef.current = xhr
        xhr.open('POST', `${API_PREFIX}/uploads?name=${encodeURIComponent(file.name)}`)
        xhr.responseType = 'json'
        xhr.upload.onprogress = event => {
          if (!event.lengthComputable) return
          const pct = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)))
          setUpload(current => (current && current.status === 'uploading' ? { ...current, progress: pct } : current))
        }
        xhr.onerror = () => {
          if (uploadXhrRef.current === xhr) uploadXhrRef.current = null
          setUpload(current => (current && current.status === 'uploading' ? { ...current, status: 'error', error: '上传失败，无法连接游戏REA后台。' } : current))
        }
        xhr.onload = () => {
          if (uploadXhrRef.current === xhr) uploadXhrRef.current = null
          let payload = xhr.response
          if (typeof payload === 'string') { try { payload = JSON.parse(payload) } catch { payload = null } }
          if (xhr.status >= 200 && xhr.status < 300 && payload?.ok) {
            setUpload({ id: payload.uploadId, name: payload.name, size: payload.size, kind: payload.kind, status: 'ready', progress: 100 })
          } else {
            setUpload(current => (current ? { ...current, status: 'error', error: payload?.error?.message || `上传失败（HTTP ${xhr.status}）。` } : current))
          }
        }
        xhr.send(file)
      }

      function pickFile() {
        setFormError('')
        fileInputRef.current?.click()
      }

      function handleFileInput(event) {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) startUpload(file)
      }

      function handleDrop(event) {
        event.preventDefault()
        event.stopPropagation()
        setDragging(false)
        const file = event.dataTransfer?.files?.[0]
        if (file) startUpload(file)
      }

      function handleDragOver(event) {
        event.preventDefault()
        event.stopPropagation()
        setDragging(true)
      }

      function handleDragLeave(event) {
        event.preventDefault()
        setDragging(false)
      }

      async function removeUpload() {
        const id = upload?.id
        if (uploadXhrRef.current) { try { uploadXhrRef.current.abort() } catch { /* noop */ } uploadXhrRef.current = null }
        setUpload(null)
        if (id) { try { await apiRequest(`/uploads/${encodeURIComponent(id)}`, { method: 'DELETE' }) } catch { /* a stale pending upload is harmless */ } }
      }

      async function chooseFolder() {
        setFormError('')
        try {
          const picked = await ctx.uiWorkspace?.pickDirectory?.()
          if (picked) setSaveDir(picked)
        } catch (error) {
          setFormError(error?.message || '无法打开文件夹选择器。')
        }
      }

      function toggleDoc(key) {
        setSelectedDocs(current => (current.includes(key) ? current.filter(item => item !== key) : [...current, key]))
      }

      function toggleType(id) {
        setSelectedTypeIds(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]))
      }

      function handleTypeKeyDown(event) {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
        const group = event.currentTarget.closest('[data-type-group]')
        if (!group) return
        const items = [...group.querySelectorAll('[role="checkbox"]')]
        const current = items.indexOf(event.currentTarget)
        let next = 0
        if (event.key === 'End') next = items.length - 1
        else if (event.key !== 'Home') next = (current + ((event.key === 'ArrowLeft' || event.key === 'ArrowUp') ? -1 : 1) + items.length) % items.length
        const target = items[next]
        if (!target) return
        event.preventDefault()
        target.focus()
      }

      function handleSourceTabKey(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const nextMode = sourceMode === 'file' ? 'url' : 'file'
        setSourceMode(nextMode)
        const tabs = [...event.currentTarget.parentElement.querySelectorAll('[role="tab"]')]
        window.setTimeout(() => tabs[nextMode === 'file' ? 0 : 1]?.focus(), 0)
      }

      async function handleStart() {
        if (starting) return
        if (anyLive) { setFormError('已有任务正在运行，请等待它完成或先在任务进度区取消。'); return }
        if (!sourceReady) { setFormError(sourceMode === 'file' ? '请先上传一个 APK 或 IPA 游戏包。' : '请输入有效的 http(s) 游戏包 URL（例如 https://example.com/game.apk）。'); return }
        if (!selectedTypeIds.length) { setFormError('请至少选择一个游戏类型。'); return }
        if (!selectedDocs.length) { setFormError('请至少勾选一份说明文件。'); return }
        if (!saveDir.trim()) { setFormError('请选择成果保存路径。'); return }
        setFormError('')
        setStarting(true)
        try {
          const body = {
            source: sourceMode === 'file' ? { kind: 'upload', uploadId: upload.id } : { kind: 'url', url: url.trim() },
            gameTypeIds: selectedTypeIds, docs: selectedDocs, saveDir: saveDir.trim(),
          }
          const result = await apiRequest('/tasks', { method: 'POST', body: JSON.stringify(body) })
          setCurrentTask(result.task)
          setActiveTaskId(result.taskId)
          setData(prev => prev ? {
            ...prev,
            activeTaskId: result.taskId,
            tasks: [result.task, ...prev.tasks.filter(item => item.id !== result.taskId)],
          } : prev)
          void refreshState()
          scrollToPanel()
        } catch (error) {
          setFormError(error.message || '无法开始任务。')
        } finally {
          setStarting(false)
        }
      }

      function selectTask(id) {
        setActiveTaskId(id)
        closeHistory()
        scrollToPanel()
      }

      function handleTaskDeleted(id) {
        setData(prev => prev ? {
          ...prev,
          activeTaskId: prev.activeTaskId === id ? null : prev.activeTaskId,
          tasks: prev.tasks.filter(task => task.id !== id),
        } : prev)
        setActiveTaskId(current => current === id ? null : current)
        setCurrentTask(current => current?.id === id ? null : current)
        void refreshState()
      }

      if (boot === 'loading') {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'gra-page' },
            h('div', { className: 'gra-boot', role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'gra-spinner gra-spinner-lg', 'aria-hidden': 'true' }),
              h('div', { className: 'gra-boot-title' }, '正在准备游戏REA…'),
              h('div', { className: 'gra-boot-sub' }, '加载任务记录、四个 Skill 与 REA 内核状态。首次运行会解包随插件附带的 REA。'),
            ),
          ),
        )
      }

      if (boot === 'error' || !data) {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'gra-page' },
            h('div', { className: 'gra-boot' },
              h('div', { className: 'gra-boot-title' }, '游戏REA 暂时无法打开'),
              h('div', { className: 'gra-boot-sub' }, bootError || '后台没有返回状态。'),
              h('button', { type: 'button', className: 'gra-btn gra-btn-primary', onClick: () => { bootRef.current = false; void bootstrap() } },
                h(Icon, { name: 'refresh', size: 16 }), '重试'),
            ),
          ),
        )
      }

      const docsAvailable = data.docs || []
      const sourceName = sourceMode === 'file' ? upload?.name : (url.trim() ? url.trim().split('/').pop() || '游戏包 URL' : '')

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'gra-page' },
          h('div', { className: 'gra-scroll', inert: (historyOpen || updatesOpen) ? true : undefined, 'aria-hidden': (historyOpen || updatesOpen) ? 'true' : undefined },
            h('div', { className: 'gra-content' },
              h('header', { className: 'gra-head' },
                h('div', { className: 'gra-identity' },
                  h('div', { className: 'gra-mark' }, h(GameReaMark, { size: 30 })),
                  h('div', { style: { minWidth: 0 } },
                    h('p', { className: 'gra-eyebrow' }, 'GAMES REA · OPEN-SOURCE REA ENGINE'),
                    h('h1', { className: 'gra-title' }, '游戏REA'),
                    h('p', { className: 'gra-subtitle' }, '拆开一款游戏，读懂它的玩法、人群、福利与爽点。'),
                  ),
                ),
                h('div', { className: 'gra-head-actions' },
                  h('button', { type: 'button', ref: updateTriggerRef, className: 'gra-btn gra-btn-ghost', onClick: () => setUpdatesOpen(true), 'aria-label': '打开更新与版本', 'aria-haspopup': 'dialog', 'aria-expanded': updatesOpen ? 'true' : 'false' },
                    h(Icon, { name: 'refresh', size: 15 }),
                    data.engine.version ? `REA v${data.engine.version} · 更新` : 'REA 更新',
                  ),
                  h('button', { type: 'button', ref: historyTriggerRef, className: 'gra-btn gra-btn-secondary', onClick: () => setHistoryOpen(true), 'aria-haspopup': 'dialog', 'aria-expanded': historyOpen ? 'true' : 'false' },
                    h(Icon, { name: 'history', size: 16 }), '任务记录',
                    h('span', { className: 'gra-badge' }, String(data.tasks.length)),
                  ),
                ),
              ),

              data.engine.error ? h('div', { className: 'gra-alert', role: 'alert' },
                h(Icon, { name: 'warning', size: 18 }),
                h('div', null, h('strong', null, 'REA 内核未就绪 '), data.engine.error, ' 可以打开「更新与版本」重试，或检查本机网络后重新加载页面。'),
              ) : null,

              h('section', { className: 'gra-feature-band', 'aria-label': '游戏REA 能做什么' },
                h('div', { className: 'gra-feature' },
                  h('span', { className: 'gra-feature-icon' }, h(Icon, { name: 'shield', size: 18 })),
                  h('div', null, h('strong', null, '完整拆包'), h('span', null, 'REA 逐条校验，保留全部常规文件')),
                ),
                h('div', { className: 'gra-feature' },
                  h('span', { className: 'gra-feature-icon' }, h(Icon, { name: 'spark', size: 18 })),
                  h('div', null, h('strong', null, '4 个专属 Skill'), h('span', null, '玩法 · 人群 · 福利 · 爽点')),
                ),
                h('div', { className: 'gra-feature' },
                  h('span', { className: 'gra-feature-icon' }, h(Icon, { name: 'terminal', size: 18 })),
                  h('div', null, h('strong', null, '真实过程'), h('span', null, '阶段、文件数、PID 与日志全部来自实际执行')),
                ),
              ),

              h('section', { className: 'gra-card gra-form-card', 'aria-label': '创建游戏REA 任务' },
                h('div', { className: 'gra-card-head' },
                  h('div', null,
                    h('p', { className: 'gra-kicker' }, 'CREATE A TASK'),
                    h('h2', { className: 'gra-card-title' }, '创建 REA 任务'),
                  ),
                  h('span', { className: `gra-ready-pill${engineReady ? '' : ' is-off'}` }, engineReady ? `REA v${data.engine.version ?? '—'} 就绪` : 'REA 内核检查中'),
                ),
                null,

                h('div', { className: 'gra-field' },
                  h(FieldHead, { num: '01', title: '游戏包', desc: '上传 APK / IPA，或粘贴下载链接' }),
                  h('div', { role: 'tablist', 'aria-label': '游戏包来源', className: 'gra-source-tabs' },
                    h('button', { type: 'button', role: 'tab', tabIndex: sourceMode === 'file' ? 0 : -1, onKeyDown: handleSourceTabKey, 'aria-selected': sourceMode === 'file' ? 'true' : 'false', className: `gra-source-tab${sourceMode === 'file' ? ' is-on' : ''}`, onClick: () => setSourceMode('file'), disabled: upload?.status === 'uploading' }, h(Icon, { name: 'upload', size: 14 }), '上传文件'),
                    h('button', { type: 'button', role: 'tab', tabIndex: sourceMode === 'url' ? 0 : -1, onKeyDown: handleSourceTabKey, 'aria-selected': sourceMode === 'url' ? 'true' : 'false', className: `gra-source-tab${sourceMode === 'url' ? ' is-on' : ''}`, onClick: () => setSourceMode('url'), disabled: upload?.status === 'uploading' }, h(Icon, { name: 'link', size: 14 }), '输入 URL'),
                  ),
                  sourceMode === 'file'
                    ? h('div', { className: 'gra-upload-wrap', onDragOver: handleDragOver, onDragLeave: handleDragLeave, onDrop: handleDrop },
                        h('input', { ref: fileInputRef, type: 'file', accept: '.apk,.ipa', style: { display: 'none' }, onChange: handleFileInput, 'aria-hidden': 'true', tabIndex: -1 }),
                        upload?.status === 'uploading'
                          ? h('div', { className: 'gra-file-card' },
                              h(KindBadge, { kind: upload.kind }),
                              h('div', { className: 'gra-file-copy' },
                                h('div', { className: 'gra-file-name', title: upload.name }, upload.name),
                                h('div', { className: 'gra-file-meta' }, `${formatBytes(upload.size)} · 正在上传 ${upload.progress}%`),
                              ),
                              h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-icon-btn', onClick: removeUpload, 'aria-label': '取消上传', title: '取消上传' }, h(Icon, { name: 'x', size: 16 })),
                              h('div', { className: 'gra-upload-progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': upload.progress, 'aria-label': '上传进度' },
                                h('div', { className: 'gra-mini-track' }, h('span', { className: 'gra-mini-fill', style: { width: `${upload.progress}%` } })),
                              ),
                            )
                          : upload?.status === 'ready'
                            ? h('div', { className: 'gra-file-card' },
                                h(KindBadge, { kind: upload.kind }),
                                h('div', { className: 'gra-file-copy' },
                                  h('div', { className: 'gra-file-name', title: upload.name }, upload.name),
                                  h('div', { className: 'gra-file-meta' }, `${formatBytes(upload.size)} · 上传完成，可立即开始`),
                                ),
                                h('span', { className: 'gra-upload-state is-ready' }, h(Icon, { name: 'check', size: 15 }), '已就绪'),
                                h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-btn-sm', onClick: pickFile }, '更换文件'),
                                h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-icon-btn', onClick: removeUpload, 'aria-label': '移除已上传文件', title: '移除文件' }, h(Icon, { name: 'x', size: 16 })),
                              )
                            : upload?.status === 'error'
                              ? h('div', { className: 'gra-file-card' },
                                  h('span', { className: 'gra-kind-badge' }, '!'),
                                  h('div', { className: 'gra-file-copy' },
                                    h('div', { className: 'gra-file-name', title: upload.name }, upload.name),
                                    h('div', { className: 'gra-file-meta', style: { color: 'var(--dsw-alias-state-error-primary)' } }, upload.error || '上传失败。'),
                                  ),
                                  h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: pickFile }, '重新选择'),
                                )
                              : h('button', { type: 'button', className: `gra-dropzone${dragging ? ' is-drag' : ''}`, onClick: pickFile },
                                  h('span', { className: 'gra-drop-icon' }, h(Icon, { name: 'upload', size: 22 })),
                                  h('span', { className: 'gra-drop-copy' },
                                    h('span', { className: 'gra-drop-title' }, '拖放 APK / IPA 到这里，或点击选择文件'),
                                    h('span', { className: 'gra-drop-hint' }, '支持 .apk 与 .ipa，单个文件最大 8 GB；上传完成后会在这里显示。'),
                                  ),
                                ),
                      )
                    : h('div', { className: 'gra-input-row' },
                        h('div', { className: 'gra-input-wrap' },
                          h(Icon, { name: 'link', size: 16 }),
                          h('input', { className: 'gra-input', type: 'url', inputMode: 'url', placeholder: 'https://example.com/game.apk', value: url, onChange: event => setUrl(event.target.value), 'aria-label': '游戏包 URL', spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' }),
                        ),
                        h('p', { className: 'gra-hint' }, '服务器会直接下载该地址；请提供可访问的 APK / IPA 静态链接。'),
                      ),
                ),

                h('div', { className: 'gra-field' },
                  h(FieldHead, { num: '02', title: '游戏类型', desc: `可多选 · 共 ${data.gameTypes.length} 个通用视角；首个选中的类型为主基线，其余作为补充；类型不代表本作必然具备其中的机制`, aside: selectedTypeIds.length ? h('span', { className: 'gra-chip' }, `已选 ${selectedTypeIds.length} 个`) : null }),
                  h('div', { className: 'gra-type-groups', role: 'group', 'aria-label': '游戏类型（可多选）', 'data-type-group': 'true' },
                    groupedTypes.map(({ group, types }) => h('div', { className: 'gra-type-group', key: group },
                      h('div', { className: 'gra-type-group-label' }, group),
                      h('div', { className: 'gra-type-grid' },
                        types.map(type => h('button', {
                          key: type.id, type: 'button', role: 'checkbox', 'aria-checked': selectedTypeIds.includes(type.id) ? 'true' : 'false', 'aria-label': type.label, title: type.tagline,
                          onKeyDown: handleTypeKeyDown,
                          className: `gra-type-chip${selectedTypeIds.includes(type.id) ? ' is-selected' : ''}`,
                          onClick: () => toggleType(type.id),
                        },
                          h('span', { className: 'gra-type-glyph', 'aria-hidden': 'true' }, Array.from(type.label)[0] || '·'),
                          h('span', { className: 'gra-type-name' }, type.label),
                        )),
                      ),
                    )),
                  ),
                  h('p', { className: 'gra-hint' }, selectedTypeIds.length
                    ? `已选：${selectedTypeLabels.join('、')}。首个「${selectedTypeLabels[0]}」作为主类型基线，其余已选类型作为补充。`
                    : '可多选；首个勾选的类型作为主类型基线，其他已选类型作为补充。'),
                ),

                h('div', { className: 'gra-field' },
                  h(FieldHead, { num: '03', title: '额外说明文件', desc: '多选 · 默认全选；按专属 Skill 规范生成，内容是所选类型基线与包内静态线索，不运行游戏', aside: h('button', { type: 'button', className: 'gra-text-link', onClick: () => setSelectedDocs(docsAvailable.map(doc => doc.key)), disabled: selectedDocs.length === docsAvailable.length }, selectedDocs.length === docsAvailable.length ? '已全选' : '全选') }),
                  h('div', { className: 'gra-doc-grid', role: 'group', 'aria-label': '额外说明文件' },
                    docsAvailable.map(doc => {
                      const on = selectedDocs.includes(doc.key)
                      return h('button', { key: doc.key, type: 'button', role: 'checkbox', 'aria-checked': on ? 'true' : 'false', className: `gra-doc-option${on ? ' is-on' : ''}`, onClick: () => toggleDoc(doc.key) },
                        h('span', { className: 'gra-check', 'aria-hidden': 'true' }, on ? h(Icon, { name: 'check', size: 12 }) : null),
                        h('span', { className: 'gra-doc-icon' }, h(Icon, { name: DOC_ICON_NAMES[doc.icon] || 'file', size: 15 })),
                        h('span', { className: 'gra-doc-copy' },
                          h('span', { className: 'gra-doc-title' }, doc.title),
                          h('span', { className: 'gra-doc-hint' }, doc.hint),
                          h('span', { className: 'gra-doc-skill' }, doc.skill),
                        ),
                      )
                    }),
                  ),
                ),

                h('div', { className: 'gra-field' },
                  h(FieldHead, { num: '04', title: '保存路径', desc: '选择成果文件夹的父目录；每次任务会在其中新建独立子文件夹，不覆盖已有成果' }),
                  h('div', { className: 'gra-input-row' },
                    h('div', { className: 'gra-input-wrap' },
                      h(Icon, { name: 'folder', size: 16 }),
                      h('input', { className: 'gra-input', type: 'text', value: saveDir, onChange: event => setSaveDir(event.target.value), placeholder: data.defaultSaveDir, 'aria-label': '保存路径', spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' }),
                    ),
                    h('button', { type: 'button', className: 'gra-btn gra-btn-secondary', onClick: chooseFolder, disabled: !ctx.uiWorkspace?.pickDirectory },
                      h(Icon, { name: 'folder', size: 15 }), '选择文件夹…',
                    ),
                  ),
                  h('p', { className: 'gra-hint' }, `默认位置：${data.defaultSaveDir}。你也可以直接编辑上面的路径。`),
                ),

                formError ? h('div', { className: 'gra-alert gra-form-error', role: 'alert' }, h(Icon, { name: 'warning', size: 17 }), h('span', null, formError)) : null,

                h('div', { className: 'gra-start-bar' },
                  h('div', { className: 'gra-start-summary' },
                    anyLive
                      ? h(React.Fragment, null, h('strong', null, '任务正在进行中。'), ' 完成或取消当前任务后即可继续创建。')
                      : missing.length
                        ? h(React.Fragment, null, h('strong', null, '还差：'), missing.join('、'), '。补齐后即可开始。')
                        : h(React.Fragment, null, '将使用 REA 完整拆包，并按 ', h('strong', null, `${selectedDocs.length} 个专属 Skill`), ' 的规范生成说明文件：内容来自所选类型基线与包内静态线索，不运行游戏；实际用时与进度来自真实执行。'),
                  ),
                  h('div', { className: 'gra-start-actions' },
                    anyLive
                      ? (liveTaskSummary && activeTaskId !== liveTaskSummary.id
                        ? h('button', { type: 'button', className: 'gra-chip gra-chip-button', onClick: () => { setActiveTaskId(liveTaskSummary.id); scrollToPanel() } }, h(Icon, { name: 'clock', size: 12 }), ' 查看正在运行的任务')
                        : h('span', { className: 'gra-chip' }, h(Icon, { name: 'clock', size: 12 }), ' 进度见下方'))
                      : null,
                    h('button', { type: 'button', className: 'gra-btn gra-btn-primary', disabled: !canStart, onClick: handleStart, 'aria-busy': starting ? 'true' : 'false' },
                      starting ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'play', size: 16 }),
                      starting ? '正在创建任务…' : anyLive ? '任务进行中…' : '立即开始',
                    ),
                  ),
                ),
              ),

              currentTask ? h('div', { ref: panelRef },
                h(TaskPanel, { task: currentTask, pollError }),
              ) : null,

              h('p', { className: 'gra-sample-line' }, '结果只写入你选择的保存目录。若当前类型与游戏实际内容不符，可以换一个类型重新生成说明文件。'),
            ),
          ),
          historyOpen ? h(HistoryDrawer, { data, selectedId: activeTaskId, onClose: closeHistory, onSelect: selectTask, onDeleted: handleTaskDeleted }) : null,
          updatesOpen ? h(UpdateDialog, { data, onClose: closeUpdates, onUpdated: refreshState, onOpenPlugins: () => { setUpdatesOpen(false); ctx.layout?.selectPanel?.('plugins') } }) : null,
        ),
      )
    }

    function TaskPanel({ task, pollError }) {
      const [actionError, setActionError] = useState('')
      const [openBusy, setOpenBusy] = useState('')
      const [cancelBusy, setCancelBusy] = useState(false)
      const logRef = useRef(null)
      const live = task.status === 'queued' || task.status === 'running'
      const docs = task.result?.docs || []
      const shownLogs = (task.logs || []).slice(-140)
      const status = statusOf(task)
      const docIconFor = { gameplay: 'play', audience: 'users', benefits: 'gift', thrills: 'spark' }

      useEffect(() => { setActionError(''); setOpenBusy(''); setCancelBusy(false) }, [task.id])
      useEffect(() => {
        const el = logRef.current
        if (el) el.scrollTop = el.scrollHeight
      }, [task.logs?.length])

      function stepState(index) {
        if (task.status === 'success') return 'done'
        if (index < (task.phase ?? 0)) return 'done'
        if (index === (task.phase ?? 0)) return task.status === 'failed' || task.status === 'cancelled' ? 'stopped' : 'active'
        return 'todo'
      }

      async function openTarget(file) {
        setActionError('')
        setOpenBusy(file || 'folder')
        try {
          await apiRequest(`/tasks/${task.id}/open`, { method: 'POST', body: JSON.stringify(file ? { file } : {}) })
        } catch (error) {
          setActionError(error.message || '无法打开成果位置。')
        } finally { setOpenBusy('') }
      }

      async function handleCancel() {
        if (cancelBusy) return
        setActionError('')
        setCancelBusy(true)
        try { await apiRequest(`/tasks/${task.id}/cancel`, { method: 'POST' }) }
        catch (error) { setActionError(error.message || '无法取消任务。') }
        finally { setCancelBusy(false) }
      }

      const proc = task.activeProcess
      const lastProc = task.lastProcess
      const procMain = proc
        ? `${proc.label} · PID ${proc.pid ?? '—'} · 正在运行`
        : lastProc
          ? `最近进程：${lastProc.label} · 退出码 ${lastProc.exitCode ?? '—'} · ${formatDuration(lastProc.durationMs)}`
          : (live ? '等待启动 REA 子进程…' : '尚未启动 REA 子进程')
      const procCmd = proc?.display || lastProc?.display || '准备游戏包时，由 DSH 主机先完成上传、下载与 SHA-256 校验。'

      return h('section', { className: 'gra-card gra-task-card', 'aria-label': '任务进度' },
        h('div', { className: 'gra-task-head' },
          h('div', { style: { minWidth: 0 } },
            h('div', { className: 'gra-task-title-row' },
              h('h2', { className: 'gra-task-title' }, task.gameName || '正在识别游戏…'),
              h(StatusPill, { task }),
            ),
            h('div', { className: 'gra-task-sub' }, task.sourceName),
            h('div', { className: 'gra-meta-chips' },
              h('span', { className: 'gra-chip' }, formatKind(task.packageKind)),
              h('span', { className: 'gra-chip' }, task.gameTypeLabel || '未选择类型'),
              h('span', { className: 'gra-chip' }, task.sourceKind === 'url' ? 'URL 下载' : '本地上传'),
              task.reaVersion ? h('span', { className: 'gra-chip' }, `REA v${task.reaVersion}`) : null,
            ),
          ),
          h('div', { className: 'gra-meta-chips', style: { marginTop: 0 } },
            h('span', { className: 'gra-chip' }, `开始 ${formatWhen(task.createdAt)}`),
          ),
        ),

        h('div', { className: 'gra-progress-block' },
          h('div', { className: 'gra-progress-head' },
            h('div', { className: 'gra-stage-label' }, task.stageLabel || '准备中'),
            h('div', { className: 'gra-progress-num', 'aria-label': `进度 ${Math.round(task.progress || 0)}%` }, Math.round(task.progress || 0), h('span', { className: 'gra-progress-pct' }, '%')),
          ),
          h('div', { className: 'gra-progress-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(task.progress || 0), 'aria-label': '任务进度' },
            h('div', { className: 'gra-progress-fill', style: { width: `${Math.max(0, Math.min(100, task.progress || 0))}%` } }),
          ),
          h('div', { className: 'gra-progress-detail', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, task.stageDetail || (task.status === 'queued' ? '正在等待前一个任务释放 REA。' : '准备进入下一阶段…')),
        ),

        h('div', { className: 'gra-stepper', 'aria-label': '任务阶段' },
          STEP_LABELS.map((label, index) => {
            const state = stepState(index)
            return h('div', { key: label, className: `gra-step is-${state}`, 'aria-current': state === 'active' ? 'step' : undefined },
              h('span', { className: 'gra-step-dot' }, state === 'done' ? h(Icon, { name: 'check', size: 12 }) : String(index + 1)),
              h('span', { className: 'gra-step-label' }, label),
            )
          }),
        ),

        h('div', { className: 'gra-proc-row' },
          h('span', { className: `gra-proc-dot${proc ? ' is-live' : ''}`, 'aria-hidden': 'true' }),
          h('div', { className: 'gra-proc-copy' },
            h('div', { className: 'gra-proc-main' }, procMain),
            h('code', { className: 'gra-proc-command', title: procCmd }, procCmd),
          ),
        ),

        pollError ? h('div', { className: 'gra-alert', role: 'alert' }, h(Icon, { name: 'warning', size: 17 }), h('span', null, `读取进度时遇到问题：${pollError} 正在自动重试…`)) : null,

        h('div', { className: 'gra-log-head' },
          h('div', { className: 'gra-log-title' }, h(Icon, { name: 'terminal', size: 15 }), '真实进程日志'),
          h('div', { className: 'gra-log-sub' }, `显示最近 ${shownLogs.length} 行 / 共 ${(task.logs || []).length} 行 · 实际执行输出`),
        ),
        h('div', { className: 'gra-log', ref: logRef, role: 'log', 'aria-label': 'REA 进程日志', 'aria-live': 'off' },
          shownLogs.length ? shownLogs.map(line => h('div', { key: line.seq, className: `gra-log-line gra-log-${line.level || 'info'}` },
            h('span', { className: 'gra-log-ts' }, `${formatClock(line.ts)}  `),
            h('span', null, line.text),
          )) : h('div', { className: 'gra-log-line gra-log-info' }, '等待进程输出…'),
        ),

        task.status === 'success'
          ? h('div', { className: 'gra-result' },
              h('div', { className: 'gra-result-head' },
                h('h3', { className: 'gra-result-title' }, '成果已就绪'),
                h('span', { className: 'gra-result-note' }, '类型基线 + 包内静态线索 · 不运行游戏 · 数值以游戏内为准'),
              ),
              h('div', { className: 'gra-stat-grid' },
                h('div', { className: 'gra-stat' }, h('span', { className: 'gra-stat-value' }, String(task.stats?.extractedFiles ?? '—')), h('span', { className: 'gra-stat-label' }, '已拆出的常规文件')),
                h('div', { className: 'gra-stat' }, h('span', { className: 'gra-stat-value' }, String(docs.length)), h('span', { className: 'gra-stat-label' }, '已生成的说明文件')),
                h('div', { className: 'gra-stat' }, h('span', { className: 'gra-stat-value' }, formatDuration(task.durationMs)), h('span', { className: 'gra-stat-label' }, '实际耗时')),
              ),
              docs.length ? h('div', { className: 'gra-result-docs' },
                docs.map(doc => h('div', { className: 'gra-doc-row', key: doc.key },
                  h('span', { className: 'gra-doc-row-icon' }, h(Icon, { name: docIconFor[doc.key] || 'file', size: 14 })),
                  h('div', { className: 'gra-doc-row-copy' },
                    h('div', { className: 'gra-doc-row-title' }, doc.filename),
                    h('div', { className: 'gra-doc-row-meta' }, `${doc.title} · ${Number(doc.chars || 0).toLocaleString('en-US')} 字 · Skill ${doc.skill}`),
                  ),
                  h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-btn-sm', 'aria-label': `打开 ${doc.filename}`, onClick: () => openTarget(doc.filename), disabled: openBusy === doc.filename },
                    openBusy === doc.filename ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'file', size: 14 }), '打开',
                  ),
                )),
              ) : null,
              h('div', { className: 'gra-result-actions' },
                h('button', { type: 'button', className: 'gra-btn gra-btn-primary', onClick: () => openTarget(null), disabled: openBusy === 'folder' },
                  openBusy === 'folder' ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'folder', size: 16 }), '前往文件夹',
                ),
                h('button', { type: 'button', className: 'gra-btn gra-btn-secondary', onClick: () => openTarget('unpacked'), disabled: openBusy === 'unpacked' },
                  openBusy === 'unpacked' ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'folder', size: 15 }), '打开拆包目录',
                ),
                h('button', { type: 'button', className: 'gra-btn gra-btn-ghost', onClick: () => openTarget('README.md'), disabled: openBusy === 'README.md' }, h(Icon, { name: 'file', size: 14 }), '成果索引'),
              ),
            )
          : null,

        task.status === 'success' && task.warnings?.length
          ? h('div', { className: 'gra-alert gra-alert-info', role: 'note' },
              h(Icon, { name: 'info', size: 18 }),
              h('div', null,
                h('div', null, h('strong', null, '拆包提示 '), task.warnings.join(' ')),
                task.extractionMode === 'collision-safe'
                  ? h('div', { style: { marginTop: '6px' } },
                      h('button', { type: 'button', className: 'gra-text-link', onClick: () => openTarget('REA证据/case-collision-map.json'), disabled: openBusy === 'REA证据/case-collision-map.json' },
                        h(Icon, { name: 'file', size: 14 }), '查看冲突路径映射',
                      ),
                    )
                  : null,
              ),
            )
          : null,

        task.status === 'failed' ? h('div', { className: 'gra-error-box', role: 'alert' },
          h('strong', null, '任务没有完成'),
          h('span', null, task.error?.message || 'REA 进程返回错误。'),
          h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, task.outputPath
            ? '已写入的中间文件与日志保留在成果目录中；修复原因后可回到表单重新开始。'
            : '任务在生成成果前失败，未生成拆包或说明文件；请检查提示后重试。'),
        ) : null,

        (task.status === 'failed' || task.status === 'cancelled') && task.outputPath
          ? h('div', { className: 'gra-result-actions' },
              h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: () => openTarget(null), disabled: openBusy === 'folder' },
                openBusy === 'folder' ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'folder', size: 14 }), '打开成果目录',
              ),
            )
          : null,

        task.status === 'queued' || task.status === 'running' ? h('div', { className: 'gra-task-foot' },
          h('span', { className: 'gra-task-foot-note' }, task.cancelRequested ? '正在取消，REA 子进程结束后会停止。' : '任务正在真实执行。你可以离开此页面，回来后仍在「任务记录」里找到它。'),
          h('button', { type: 'button', className: 'gra-btn gra-btn-danger gra-btn-sm', onClick: handleCancel, disabled: cancelBusy || Boolean(task.cancelRequested) },
            cancelBusy || task.cancelRequested ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'x', size: 14 }),
            task.cancelRequested ? '正在取消…' : '取消任务',
          ),
        ) : null,

        task.status === 'success' ? h('div', { className: 'gra-task-foot' },
          h('span', { className: 'gra-task-foot-note', title: task.outputPath || '' }, task.outputPath || ''),
          h('div', { className: 'gra-result-actions' },
            h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-btn-sm', onClick: () => openTarget('REA报告.json') }, h(Icon, { name: 'terminal', size: 14 }), 'REA 报告'),
            h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-btn-sm', onClick: () => openTarget('REA任务日志.log') }, h(Icon, { name: 'file', size: 14 }), '完整日志'),
          ),
        ) : null,

        actionError ? h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, actionError)) : null,
      )
    }

    function HistoryDrawer({ data, selectedId, onClose, onSelect, onDeleted }) {
      const tasks = data.tasks || []
      const docs = Object.fromEntries((data.docs || []).map(doc => [doc.key, doc]))
      const dialogRef = useRef(null)
      const [pendingDeleteId, setPendingDeleteId] = useState(null)
      const [deletingId, setDeletingId] = useState(null)
      const [deleteError, setDeleteError] = useState('')
      useFocusTrap(dialogRef)

      async function deleteTask(task) {
        if (deletingId) return
        setDeleteError('')
        setDeletingId(task.id)
        try {
          await apiRequest(`/tasks/${encodeURIComponent(task.id)}`, { method: 'DELETE' })
          setPendingDeleteId(null)
          onDeleted(task.id)
        } catch (error) {
          if (error.status === 404) {
            setPendingDeleteId(null)
            onDeleted(task.id)
          } else {
            setDeleteError(error.message || '删除任务记录失败。')
          }
        } finally {
          setDeletingId(null)
        }
      }

      return h('div', { className: 'gra-overlay', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('aside', { ref: dialogRef, className: 'gra-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': '任务记录' },
          h('div', { className: 'gra-drawer-head' },
            h('div', null,
              h('h2', { className: 'gra-drawer-title' }, '任务记录'),
              h('p', { className: 'gra-drawer-desc' }, `共 ${tasks.length} 条 REA 任务 · 按创建时间从新到旧`),
            ),
            h('button', { type: 'button', autoFocus: true, className: 'gra-btn gra-btn-ghost gra-icon-btn', onClick: onClose, 'aria-label': '关闭任务记录' }, h(Icon, { name: 'x', size: 18 })),
          ),
          h('div', { className: 'gra-drawer-body' },
            deleteError ? h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, deleteError)) : null,
            tasks.length ? tasks.map(task => {
              const status = statusOf(task)
              const locked = task.status === 'queued' || task.status === 'running'
              const confirming = pendingDeleteId === task.id
              const deleting = deletingId === task.id
              return h('div', { key: task.id, className: 'gra-history-item' },
                h('div', { className: 'gra-history-row', 'aria-current': task.id === selectedId ? 'true' : undefined },
                  h('button', {
                    type: 'button', className: 'gra-history-main', disabled: deleting,
                    onClick: () => onSelect(task.id), 'aria-label': `查看任务：${task.gameName}，${status.label}`,
                  },
                    h('div', { className: 'gra-history-top' },
                      h('span', { className: 'gra-history-name' }, task.gameName || '未命名游戏'),
                      h(StatusPill, { task }),
                    ),
                    h('div', { className: 'gra-history-meta' },
                      h('span', { className: 'gra-chip' }, formatKind(task.packageKind)),
                      h('span', null, task.gameTypeLabel || '未选择类型'),
                      h('span', null, '·'),
                      h('span', null, formatWhen(task.createdAt)),
                      task.durationMs ? h('span', null, `· ${formatDuration(task.durationMs)}`) : null,
                    ),
                    task.docs?.length ? h('div', { className: 'gra-history-meta' },
                      task.status === 'success'
                        ? task.docs.map(key => h('span', { key }, `✓ ${docs[key]?.title || key}`))
                        : h('span', null, `计划：${task.docs.map(key => docs[key]?.title || key).join('、')}`),
                    ) : null,
                    task.outputPath ? h('span', { className: 'gra-history-path', title: task.outputPath }, task.outputPath) : null,
                  ),
                  h('button', {
                    type: 'button', className: 'gra-btn gra-btn-ghost gra-history-delete',
                    disabled: locked || deleting,
                    title: locked ? '任务进行中，停止后才能删除记录' : '删除这条历史记录',
                    'aria-label': `删除任务记录：${task.gameName}，${status.label}`,
                    onClick: () => { setDeleteError(''); setPendingDeleteId(confirming ? null : task.id) },
                  }, h(Icon, { name: 'trash', size: 15 })),
                ),
                confirming ? h('div', { className: 'gra-history-confirm', role: 'group', 'aria-label': `确认删除记录：${task.gameName}` },
                  h('div', { className: 'gra-history-confirm-text' },
                    h('strong', null, '只删除这条历史记录和日志？'),
                    h('span', null, '成果文件夹和上传的游戏包不会被删除。'),
                  ),
                  h('div', { className: 'gra-history-confirm-actions' },
                    h('button', {
                      type: 'button', className: 'gra-btn gra-btn-danger gra-btn-sm',
                      onClick: () => deleteTask(task), disabled: deleting,
                    },
                      deleting ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'trash', size: 14 }),
                      deleting ? '正在删除…' : '删除记录',
                    ),
                    h('button', { type: 'button', className: 'gra-btn gra-btn-ghost gra-btn-sm', onClick: () => setPendingDeleteId(null), disabled: deleting }, '取消'),
                  ),
                ) : null,
              )
            }) : h('div', { className: 'gra-empty' },
              h('div', { className: 'gra-empty-icon' }, h(Icon, { name: 'history', size: 22 })),
              h('strong', null, '还没有 REA 记录'),
              h('p', null, '在上方创建第一个任务。每个任务的类型、文件、结果目录与状态都会保存在这里。'),
            ),
          ),
          h('div', { className: 'gra-drawer-foot' }, '记录只保存在这台设备。点击一条记录可回到它的进度、日志与成果；删除记录不会删除成果文件夹或上传的游戏包。'),
        ),
      )
    }

    function UpdateDialog({ data, onClose, onUpdated, onOpenPlugins }) {
      const [phase, setPhase] = useState('checking')
      const [info, setInfo] = useState(null)
      const [error, setError] = useState('')
      const [installing, setInstalling] = useState(false)
      const [installError, setInstallError] = useState('')
      const [installed, setInstalled] = useState(null)
      const [pluginPhase, setPluginPhase] = useState('checking')
      const [pluginInfo, setPluginInfo] = useState(null)
      const [pluginError, setPluginError] = useState('')
      const [pluginUpdating, setPluginUpdating] = useState(false)
      const [pluginUpdateError, setPluginUpdateError] = useState('')
      const [pluginUpdated, setPluginUpdated] = useState(null)
      const dialogRef = useRef(null)
      useFocusTrap(dialogRef)

      async function check() {
        setPhase('checking')
        setError('')
        try {
          const result = await apiRequest('/updates/check', { method: 'POST' })
          setInfo(result)
          setPhase('ready')
        } catch (err) {
          setError(err.message || '检查更新失败。')
          setPhase('error')
        }
      }

      useEffect(() => { void check(); void checkPlugin() }, [])

      async function checkPlugin() {
        setPluginPhase('checking')
        setPluginError('')
        try {
          const result = await apiRequest('/updates/plugin/check', { method: 'POST' })
          setPluginInfo(result)
          setPluginPhase('ready')
        } catch (err) {
          setPluginError(err.message || '检查游戏REA 插件更新失败。')
          setPluginPhase('error')
        }
      }

      async function installPluginUpdate() {
        if (pluginUpdating) return
        setPluginUpdating(true)
        setPluginUpdateError('')
        setPluginUpdated(null)
        try {
          const result = await apiRequest('/updates/plugin/install', { method: 'POST' })
          setPluginUpdated(result)
          if (result.updated) {
            setPluginInfo(prev => prev ? {
              ...prev, hasUpdate: false, canInstall: false,
              currentVersion: result.currentVersion || prev.currentVersion,
              message: `已是最新版本（v${result.currentVersion || prev.currentVersion}）。`,
            } : prev)
          }
          window.setTimeout(() => { void onUpdated() }, result.needsReload ? 1600 : 300)
        } catch (err) {
          setPluginUpdateError(err.message || '更新游戏REA 插件失败。')
        } finally {
          setPluginUpdating(false)
        }
      }

      async function installUpdate() {
        if (installing) return
        setInstalling(true)
        setInstallError('')
        setInstalled(null)
        try {
          const result = await apiRequest('/updates/install', { method: 'POST' })
          setInstalled(result)
          setInfo(prev => prev ? { ...prev, currentVersion: result.currentVersion, latestVersion: result.latestVersion, hasUpdate: false } : prev)
          await onUpdated()
        } catch (err) {
          setInstallError(err.message || '更新 REA 失败。')
        } finally { setInstalling(false) }
      }

      const running = (data.tasks || []).some(task => task.status === 'queued' || task.status === 'running')
      const current = info?.currentVersion || data.engine.version || '—'
      const latest = info?.latestVersion || data.engine.latestVersion || null
      const hasUpdate = Boolean(info?.hasUpdate)
      const pluginHasUpdate = Boolean(pluginInfo?.hasUpdate)
      const pluginCanInstall = Boolean(pluginInfo?.canInstall)
      const pluginBusy = pluginUpdating || running

      return h('div', { className: 'gra-overlay is-center', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('section', { ref: dialogRef, className: 'gra-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '更新与版本' },
          h('div', { className: 'gra-modal-head' },
            h('div', null,
              h('h2', { className: 'gra-modal-title' }, '更新与版本'),
              h('p', { className: 'gra-modal-desc' }, 'REA 内核从 npm 的 rea-agents 获取并做 SHA-512 校验；游戏REA 插件通过 DSH 插件管理器检查并安装上游更新。无论哪一种更新，都不会删除本机任务记录。'),
            ),
            h('button', { type: 'button', autoFocus: true, className: 'gra-btn gra-btn-ghost gra-icon-btn', onClick: onClose, 'aria-label': '关闭更新与版本' }, h(Icon, { name: 'x', size: 18 })),
          ),
          h('div', { className: 'gra-update-stack' },
            h('div', { className: 'gra-update-card' },
              h('div', { className: 'gra-update-card-head' },
                h('div', { className: 'gra-update-name' }, h(Icon, { name: 'refresh', size: 16 }), 'REA 内核'),
                h('span', { className: 'gra-version-pill' }, `v${current}`),
              ),
              phase === 'checking' ? h('div', { className: 'gra-update-progress', role: 'status' }, h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }), '正在检查 npm 上的最新版本…') : null,
              phase === 'error' ? h(React.Fragment, null,
                h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, error)),
                h('div', { className: 'gra-update-actions' }, h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: check }, h(Icon, { name: 'refresh', size: 14 }), '重新检查')),
              ) : null,
              phase === 'ready' && info ? h('div', { className: 'gra-update-body' },
                hasUpdate
                  ? h('div', { className: 'gra-update-line' },
                      h('span', null, '发现新版本'),
                      h('span', { className: 'gra-update-arrow' }, '·'),
                      h('strong', null, `v${latest}`),
                      h('span', { className: 'gra-update-muted' }, '（当前 v' + current + '）'),
                    )
                  : h('div', { className: 'gra-update-ok' }, h(Icon, { name: 'check', size: 15 }), latest ? `已是最新版本（v${current}，npm 最新 v${latest}）` : `已是最新版本（v${current}）`),
                hasUpdate ? h('div', { className: 'gra-update-muted' }, '更新会下载 rea-agents@latest，校验 SHA-512 后安装到本机数据目录；更新期间当前 REA 内核保持不变。') : null,
                installed?.updated ? h('div', { className: 'gra-update-ok' }, h(Icon, { name: 'check', size: 15 }), `已更新到 v${installed.currentVersion}，下一次任务将使用它。`) : null,
                installing ? h('div', { className: 'gra-update-progress', role: 'status' }, h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }), '正在下载 REA 更新、校验并安装，请稍候…') : null,
                installError ? h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, installError)) : null,
                hasUpdate ? h('div', { className: 'gra-update-actions' },
                  h('button', { type: 'button', className: 'gra-btn gra-btn-primary', onClick: installUpdate, disabled: installing || running },
                    installing ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'download', size: 16 }),
                    installing ? '正在更新…' : `更新到 v${latest}`,
                  ),
                  running && !installing ? h('span', { className: 'gra-update-muted' }, '请先等当前任务结束或取消，再更新内核。') : null,
                ) : h('div', { className: 'gra-update-actions' }, h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: check }, h(Icon, { name: 'refresh', size: 14 }), '重新检查')),
              ) : null,
            ),
            h('div', { className: 'gra-update-card' },
              h('div', { className: 'gra-update-card-head' },
                h('div', { className: 'gra-update-name' }, h(Icon, { name: 'spark', size: 16 }), '游戏REA 插件'),
                h('span', { className: 'gra-version-pill' }, `v${pluginInfo?.currentVersion || data.plugin.version}`),
              ),
              h('p', { className: 'gra-plugin-update-note' }, '检查上游新版本并通过 DSH 插件管理器安装。本地 Git 链接会在工作区干净的前提下快进到上游提交并重新加载插件；本机的任务记录、上传缓存与已安装的 REA 内核不会被删除。'),
              pluginPhase === 'checking' ? h('div', { className: 'gra-update-progress', role: 'status' }, h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }), '正在检查游戏REA 插件更新…') : null,
              pluginPhase === 'error' ? h(React.Fragment, null,
                h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, pluginError)),
                h('div', { className: 'gra-update-actions' },
                  h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: checkPlugin, disabled: pluginUpdating }, h(Icon, { name: 'refresh', size: 14 }), '重新检查'),
                ),
              ) : null,
              pluginPhase === 'ready' && pluginInfo ? h('div', { className: 'gra-update-body' },
                pluginInfo.status === 'unavailable'
                  ? h('div', { className: 'gra-update-muted' }, pluginInfo.message || '暂时无法检查游戏REA 插件更新。')
                  : pluginHasUpdate
                    ? h('div', { className: 'gra-update-line' },
                        h('span', null, pluginInfo.kind === 'git-link' ? '发现新提交' : '发现新版本'),
                        h('span', { className: 'gra-update-arrow' }, '·'),
                        pluginInfo.kind === 'git-link' && pluginInfo.latestVersion === pluginInfo.currentVersion
                          ? h('strong', null, `${pluginInfo.branch || 'main'}@${pluginInfo.latestCommit || '最新'}`)
                          : h('strong', null, `v${pluginInfo.latestVersion}`),
                        h('span', { className: 'gra-update-muted' }, `（当前 v${pluginInfo.currentVersion}）`),
                      )
                    : h('div', { className: 'gra-update-ok' }, h(Icon, { name: 'check', size: 15 }), pluginInfo.message || `已是最新版本（v${pluginInfo.currentVersion}）`),
                pluginHasUpdate && !pluginCanInstall ? h('div', { className: 'gra-update-muted' }, pluginInfo.message) : null,
                pluginHasUpdate && pluginCanInstall && pluginInfo.kind === 'git-link'
                  ? h('div', { className: 'gra-update-muted' }, '将快进到上游提交；更新后会重新加载插件。')
                  : null,
                pluginUpdated?.updated ? h('div', { className: 'gra-update-ok' },
                  h(Icon, { name: 'check', size: 15 }),
                  `已更新到 v${pluginUpdated.currentVersion}。` + (pluginUpdated.restartRequired ? ' 需要重启 DSH 后生效。' : pluginUpdated.needsReload ? ' 正在重新加载插件…' : ''),
                ) : null,
                pluginUpdating ? h('div', { className: 'gra-update-progress', role: 'status' }, h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }), '正在更新游戏REA 插件，请稍候…') : null,
                pluginUpdateError ? h('div', { className: 'gra-error-box', role: 'alert' }, h('span', null, pluginUpdateError)) : null,
                h('div', { className: 'gra-update-actions' },
                  pluginHasUpdate && pluginCanInstall ? h('button', {
                    type: 'button', className: 'gra-btn gra-btn-primary', onClick: installPluginUpdate,
                    disabled: pluginBusy, 'aria-busy': pluginUpdating ? 'true' : 'false',
                  },
                    pluginUpdating ? h('span', { className: 'gra-spinner', 'aria-hidden': 'true' }) : h(Icon, { name: 'download', size: 16 }),
                    pluginUpdating ? '正在更新…' : pluginInfo.kind === 'git-link' && pluginInfo.latestVersion === pluginInfo.currentVersion ? '更新到最新提交' : `更新到 v${pluginInfo.latestVersion}`,
                  ) : null,
                  h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: checkPlugin, disabled: pluginUpdating }, h(Icon, { name: 'refresh', size: 14 }), '重新检查'),
                ),
                running && pluginHasUpdate && pluginCanInstall ? h('div', { className: 'gra-update-muted' }, '请先等当前 REA 任务结束或取消，再更新插件。') : null,
              ) : null,
              h('div', { className: 'gra-update-actions' },
                h('button', { type: 'button', className: 'gra-btn gra-btn-secondary gra-btn-sm', onClick: onOpenPlugins }, h(Icon, { name: 'external', size: 14 }), '打开插件管理'),
                h('span', { className: 'gra-update-muted' }, '也可以前往 DSH 插件管理器查看或手动更新。'),
              ),
            ),
            h('p', { className: 'gra-sample-line' }, 'REA 是 morluto/rea 的开源项目（MIT）。游戏REA 只调用它的 inspect-artifact / extract-artifact / inspect-plist 等静态分析命令，不上传游戏包，也不会运行 APK/IPA。'),
          ),
        ),
      )
    }

    return {
      inject: ['slots', 'layout', 'uiWorkspace'],
      apply(ctx) {
        function GameReaSidebarIcon(props) {
          return h(GameReaMark, { size: props.size || 36, active: Boolean(props.active) })
        }
        function GamesReaContextPage(props) {
          return h(GamesReaPage, { ...props, pluginCtx: ctx })
        }
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'games-rea' }, GamesReaContextPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'games-rea', order: 30, label: () => '游戏REA',
        }, GameReaSidebarIcon))
      },
    }
  },
})

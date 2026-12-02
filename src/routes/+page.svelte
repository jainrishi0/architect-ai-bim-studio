<script lang="ts">
  const modules = [
    { number: '01', title: 'Plan', detail: 'Draft walls, openings and room boundaries', state: 'Foundation' },
    { number: '02', title: 'Model', detail: 'Build a coordinated, editable 3D model', state: 'Planned' },
    { number: '03', title: 'Interior', detail: 'Finishes, furniture and custom millwork', state: 'Planned' },
    { number: '04', title: 'Document', detail: 'Schedules, quantities and drawing sheets', state: 'Planned' }
  ];
</script>

<svelte:head>
  <title>Architect AI BIM Studio</title>
  <meta name="description" content="An interior-first, AI-native BIM and spatial design studio." />
</svelte:head>

<main class="shell">
  <header class="topbar">
    <a class="brand" href="/" aria-label="Architect AI BIM Studio home">
      <span class="mark">A<span>.</span></span>
      <span class="brand-copy"><strong>ARCHITECT AI</strong><small>BIM STUDIO</small></span>
    </a>
    <div class="top-meta"><span class="live-dot"></span> PRODUCT FOUNDATION <span class="version">v0.1</span></div>
  </header>

  <section class="hero">
    <div class="eyebrow">THE DESIGN WORKSPACE, REIMAGINED</div>
    <h1>Think in space.<br /><em>Build with precision.</em></h1>
    <p class="intro">A connected studio for interior architecture — from the first measured line to a coordinated model, material story and construction-ready documentation.</p>
    <div class="hero-actions">
      <button class="primary" onclick={() => document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' })}>Explore workspace <span>↘</span></button>
      <span class="quiet">Independent · Open foundation · AI-native</span>
    </div>
  </section>

  <section id="workspace" class="workspace">
    <div class="workspace-head">
      <div><div class="eyebrow">WORKSPACE / OVERVIEW</div><h2>One project. Every layer.</h2></div>
      <span class="project-tag">NEW PROJECT <b>+</b></span>
    </div>
    <div class="modules">
      {#each modules as module}
        <article class="module">
          <div class="module-top"><span>{module.number}</span><span class:foundation={module.state === 'Foundation'} class="state">{module.state}</span></div>
          <h3>{module.title}</h3>
          <p>{module.detail}</p>
          <div class="module-line"></div>
        </article>
      {/each}
    </div>
    <div class="canvas-preview">
      <div class="canvas-toolbar"><span>MODEL SPACE</span><span>ORTHOGRAPHIC <b>⌄</b></span><span>MM <b>⌄</b></span></div>
      <div class="canvas-grid"><div class="axis-x"></div><div class="axis-y"></div><div class="draft-room"><span>01</span><span>ROOM BOUNDARY · PREVIEW</span></div></div>
      <div class="canvas-footer"><span>Geometry engine is being established</span><span>● READY FOR ITERATION</span></div>
    </div>
  </section>

  <footer><span>ARCHITECT AI BIM STUDIO</span><span>DESIGNED FOR THE WAY SPACES ARE MADE.</span></footer>
</main>

<style>
  .shell { max-width: 1440px; margin: auto; padding: 0 64px; }
  .topbar { height: 88px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--line); }
  .brand { display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; }
  .mark { font: 800 31px Manrope; letter-spacing: -3px; color: #f2eee5; }
  .mark span { color: var(--accent); }
  .brand-copy { display: grid; gap: 2px; font-size: 10px; letter-spacing: 1.7px; }
  .brand-copy small { color: var(--muted); font-size: 9px; letter-spacing: 2.5px; }
  .top-meta { font-size: 10px; letter-spacing: 1.3px; color: var(--muted); display: flex; align-items: center; gap: 9px; }
  .live-dot { width: 6px; height: 6px; border-radius: 50%; background: #9bc49c; }
  .version { border: 1px solid var(--line); border-radius: 4px; padding: 5px 8px; margin-left: 8px; }
  .hero { padding: 94px 0 84px; max-width: 850px; }
  .eyebrow { color: var(--accent); font-size: 10px; font-weight: 700; letter-spacing: 2.2px; }
  h1 { font: 600 clamp(48px, 6vw, 86px)/1.05 Manrope; letter-spacing: -4px; margin: 26px 0; }
  h1 em { font-style: normal; color: #a5a6af; }
  .intro { color: #a5a6af; font-size: 16px; line-height: 1.8; max-width: 610px; }
  .hero-actions { display: flex; align-items: center; gap: 22px; margin-top: 32px; }
  .primary { border: 0; background: var(--accent); color: #17140f; padding: 13px 18px; border-radius: 5px; font-weight: 700; font-size: 12px; }
  .primary span { margin-left: 18px; }
  .quiet { color: var(--muted); font-size: 11px; }
  .workspace { border: 1px solid var(--line); border-radius: 12px; padding: 30px; background: #15161b; }
  .workspace-head { display: flex; justify-content: space-between; align-items: end; margin-bottom: 25px; }
  h2 { font: 600 25px Manrope; letter-spacing: -.8px; margin: 10px 0 0; }
  .project-tag { font-size: 10px; letter-spacing: 1px; color: var(--muted); }
  .project-tag b { color: var(--accent); font-size: 16px; margin-left: 10px; }
  .modules { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .module { background: var(--surface-1); border: 1px solid #292a32; border-radius: 7px; padding: 18px; min-height: 150px; }
  .module-top { display: flex; justify-content: space-between; font-size: 10px; color: #777985; }
  .state { color: #767984; font-size: 9px; }
  .state.foundation { color: #a5c8a7; }
  h3 { font: 600 19px Manrope; margin: 24px 0 7px; }
  .module p { color: var(--muted); font-size: 11px; line-height: 1.5; min-height: 32px; margin: 0; }
  .module-line { height: 2px; width: 30px; background: #41424c; margin-top: 15px; }
  .canvas-preview { margin-top: 14px; background: #101115; border: 1px solid #292a32; border-radius: 7px; overflow: hidden; }
  .canvas-toolbar, .canvas-footer { display: flex; justify-content: space-between; padding: 12px 16px; font-size: 9px; letter-spacing: 1px; color: #7e808b; }
  .canvas-toolbar { border-bottom: 1px solid #25262d; }
  .canvas-toolbar b { color: #b7b8c0; margin-left: 8px; }
  .canvas-grid { height: 190px; position: relative; background-image: linear-gradient(#22232a 1px, transparent 1px), linear-gradient(90deg, #22232a 1px, transparent 1px); background-size: 24px 24px; background-position: center; }
  .axis-x, .axis-y { position: absolute; background: #51423a; opacity: .8; }
  .axis-x { width: 100%; height: 1px; top: 50%; }
  .axis-y { height: 100%; width: 1px; left: 50%; }
  .draft-room { position: absolute; width: 210px; height: 110px; border: 1px solid #c9a66b; top: 50%; left: 50%; transform: translate(-50%,-50%); display: flex; flex-direction: column; justify-content: space-between; padding: 9px; color: #c9a66b; font-size: 8px; letter-spacing: 1px; }
  .canvas-footer { border-top: 1px solid #25262d; }
  .canvas-footer span:last-child { color: #8db28e; }
  footer { display: flex; justify-content: space-between; color: #62646f; font-size: 9px; letter-spacing: 1.4px; padding: 28px 0 38px; }
  @media (max-width: 850px) { .shell { padding: 0 22px; } .hero { padding: 65px 0; } .modules { grid-template-columns: repeat(2, 1fr); } .workspace { padding: 18px; } h1 { letter-spacing: -2px; } }
  @media (max-width: 520px) { .top-meta { font-size: 8px; } .hero-actions { align-items: flex-start; flex-direction: column; } .modules { grid-template-columns: 1fr; } .workspace-head { align-items: flex-start; flex-direction: column; gap: 16px; } footer { gap: 16px; flex-direction: column; } }
</style>

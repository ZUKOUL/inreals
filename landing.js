(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const toggle = (el, active) => el.setAttribute('aria-pressed', String(active));

  const menu = one('.menu');
  const menuOpen = open => {
    menu.setAttribute('aria-expanded', String(open));
    one('.mast').classList.toggle('open', open);
  };
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menuOpen(open);
    if (open) one('#nav a').focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      menuOpen(false);
      menu.focus();
    }
  });
  one('.mast').addEventListener('focusout', event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) menuOpen(false);
  });

  // Independent of the workspace and API. All example copy and observations live on this page.
  const examples = [
    {
      topic: 'Portrait à la fenêtre', day: {views: 3000,sales: 4}, week: {views: 8500,sales: 9},
      hooks: ['Une fenêtre suffit pour ce portrait.', 'Pourquoi ce visage paraît-il si plat ?', 'Un portrait doux, sans studio.'],
      technique: 'Tourne ton modèle de trois quarts vers la fenêtre. Applique le filtre Brume pour adoucir les ombres.',
      short: 'Place ton modèle à côté de la fenêtre. Ajoute Brume et regarde les ombres sur sa joue.'
    },
    {
      topic: 'La lumière du matin', day: {views: 4800,sales: 14}, week: {views: 19600,sales: 42},
      hooks: ['Cette lumière de 7 h du matin, je l’ai recréée à midi.', 'Tu as raté le lever du soleil ?', 'Midi dehors, l’aube sur la photo.'],
      technique: 'Baisse les hautes lumières pour retrouver les détails du ciel. Applique le filtre Aube pour réchauffer les tons clairs.',
      short: 'Réduis les hautes lumières et réchauffe le paysage avec Aube.'
    },
    {
      topic: 'Recadrage vertical', day: {views: 2160,sales: 2}, week: {views: 5500,sales: 4},
      hooks: ['Cette photo cache trois cadrages.', 'Ton sujet se perd dans le décor ?', 'Même paysage, autre point de vue.'],
      technique: 'Passe le cadre en vertical et place le sommet dans le tiers supérieur. Le filtre Roche fait ressortir les reliefs.',
      short: 'Recadre sur le sommet, puis applique Roche pour faire ressortir les reliefs.'
    },
    {
      topic: 'Avant / après en un geste', day: {views: 12000,sales: 8}, week: {views: 26400,sales: 16},
      hooks: ['Ces deux photos ont été prises à la même seconde.', 'Et si tu pouvais changer la lumière après la prise de vue ?', 'Même photo. Un seul réglage.'],
      technique: 'Voici le fichier brut. Je fais glisser le filtre Aube sur la photo. Regarde le ciel se réchauffer et les montagnes rester bleues.',
      short: 'Je passe du fichier brut au filtre Aube. Regarde la couleur du ciel.'
    },
    {
      topic: 'Des couleurs cohérentes', day: {views: 3720,sales: 5}, week: {views: 8800,sales: 11},
      hooks: ['Trois villes, trois appareils, une même palette.', 'Pourquoi ces photos vont-elles si bien ensemble ?', 'Une série cohérente en deux gestes.'],
      technique: 'Je choisis le filtre Cobalt pour les trois photos, puis j’ajuste l’exposition de chacune pour équilibrer les bleus.',
      short: 'Applique Cobalt à toute ta série et ajuste la luminosité de chaque image.'
    },
    {
      topic: 'Les reflets après la pluie', day: {views: 2640,sales: 3}, week: {views: 7400,sales: 7},
      hooks: ['Voici pourquoi je garde mon appareil sous la pluie.', 'Tu vois un trottoir mouillé ou un deuxième ciel ?', 'Retourne la ville en un geste.'],
      technique: 'Pose le téléphone au ras de la flaque. Avec le filtre Nuit, le reflet des néons se détache du bitume.',
      short: 'Cadre le reflet au ras du sol. Le filtre Nuit fait ressortir les néons.'
    }
  ];
  const endings = [
    'Retrouve les 12 presets Alba dans ma boutique. Le lien est dans ma bio.',
    'Pour essayer ce rendu, ouvre le pack Alba via le lien sous la vidéo.',
    'Pack Alba, lien en bio.'
  ];
  let period = 'day';
  let metric = 'views';
  let selected = 3;
  let variant = 0;
  let feedback;
  const format = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
  const bars = all('.chart button');
  const variants = all('[data-script]');

  function updateGraph() {
    const unit = metric === 'views' ? ' vues' : ' ventes';
    const values = examples.map(sample => sample[period][metric]);
    const peers = values.filter((_, i) => i !== selected).sort((a,b) => a-b);
    const median = peers[Math.floor(peers.length / 2)];
    const peak = Math.max(...values);
    one('#views').textContent = format.format(values[selected]) + unit;
    one('#lift').textContent = format.format(values[selected]/median) + '× la médiane';
    one('#topic').textContent = examples[selected].topic;
    all('[data-metric]').forEach(button => toggle(button,button.dataset.metric === metric));
    all('[data-window]').forEach(button => toggle(button,button.dataset.window === period));
    bars.forEach((bar, i) => {
      toggle(bar,i===selected);
      bar.style.setProperty('--height', values[i] / peak * 100 + '%');
      bar.title = examples[i].topic+' · '+format.format(values[i])+unit;
      bar.setAttribute('aria-label',bar.textContent+' · '+bar.title);
    });
  }

  function updateScript() {
    const sample = examples[selected];
    one('#hook').textContent = sample.hooks[variant];
    one('#body').textContent = variant === 2 ? sample.short : sample.technique;
    one('#cta').textContent = endings[variant];
    variants.forEach((button,i) => {
      toggle(button,i===variant);
      button.setAttribute('aria-label','Script '+(i+1));
    });
    clearTimeout(feedback);
    one('#studio .copy span').textContent = 'Copier';
  }
  bars.forEach((button,i) => button.addEventListener('click', () => {
    selected = i;
    variant = 0;
    updateGraph();
    updateScript();
  }));
  all('[data-metric]').forEach(button => button.addEventListener('click', () => {
    metric = button.dataset.metric;
    updateGraph();
  }));
  all('[data-window]').forEach(button => button.addEventListener('click', () => {
    period = button.dataset.window;
    updateGraph();
  }));
  variants.forEach((button,i) => button.addEventListener('click', () => {
    variant = i;
    updateScript();
  }));
  one('#studio .copy').addEventListener('click', async () => {
    const label = one('#studio .copy span');
    try {
      await navigator.clipboard.writeText(all('.script p').map(p => p.textContent).join('\n\n'));
      label.textContent = 'Copié';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(one('.script'));
      label.textContent = 'Texte sélectionné';
    }
    clearTimeout(feedback);
    feedback = setTimeout(()=> { label.textContent = 'Copier'; }, 2500);
  });

  function showStep(step, trigger) {
    const active = one('#'+step);
    all('.steps button').forEach(button => toggle(button,button.dataset.show === (step === 'receipt'?'shop':step)));
    all('.demo-panel').forEach(panel => { panel.hidden = panel !== active; });
    if (trigger.closest('.stage') || trigger.matches('.bento')) {
      const title = active.querySelector('h3');
      title.tabIndex = -1;
      title.focus({preventScroll:true});
      if (trigger.closest('.stage')) active.scrollIntoView({block:'nearest'});
    }
  }
  all('[data-show]').forEach(button => button.addEventListener('click', () => {
    if (button.closest('#receipt')) {
      period='day';
      metric='views';
      selected=3;
      variant=0;
      updateGraph();
      updateScript();
    }
    showStep(button.dataset.show,button);
  }));
  all('a[href="#demo"]:not([data-show])').forEach(link => link.addEventListener('click',()=>showStep('ideas',link)));
  updateGraph();
  updateScript();

  const tasks = all('.planner input');
  function progress() {
    const done = tasks.filter(task=>task.checked).length;
    const remaining = tasks.reduce((sum, task) => sum + (task.checked ? 0 : Number.parseInt(task.closest('label').querySelector('small').textContent,10)),0);
    one('progress').value = done;
    one('#count').textContent = done + ' sur ' + tasks.length;
    one('#remaining').textContent = done === tasks.length ? 'Plan terminé' : remaining + ' min restantes';
  }
  tasks.forEach(task=>task.addEventListener('change',progress));
  progress();
})();

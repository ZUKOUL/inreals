'use strict';
window.shopwayAccount = (() => {
  const groups = [
    [
      'Organisation',
      'calendar',
      [
        ['today', 'Mes tâches'],
        ['overview', 'Vue d’ensemble'],
        ['ideas', 'Idées'],
        ['shoot', 'Tournage'],
      ],
    ],
    [
      'Création de contenu',
      'media',
      [
        ['create', 'Création IA'],
        ['board', 'Tableau IA'],
        ['studio', 'Adapter une vidéo'],
        ['library', 'Collection'],
        ['captures', 'Captures iPhone'],
      ],
    ],
    [
      'Veille',
      'radar',
      [
        ['tracking', 'Tracking concurrents'],
        ['references', 'Références'],
        ['growth', 'Suivi des performances'],
      ],
    ],
    [
      'Profils',
      'users',
      [
        ['account', 'Mon compte'],
        ['avatars', 'Avatars IA'],
        ['scenes', 'Décors'],
      ],
    ],
    [
      'Produits digitaux',
      'tag',
      [
        ['storefront', 'Vitrine'],
        ['products', 'Produits'],
        ['marketing', 'Marketing'],
      ],
    ],
    [
      'Statistiques',
      'stats',
      [
        ['dashboard', 'Dashboard'],
        ['analytics', 'Analyses'],
      ],
    ],
    [
      'Ventes et paiements',
      'sales',
      [
        ['orders', 'Commandes'],
        ['finance', 'Versements'],
        ['customers', 'Clients'],
      ],
    ],
    [
      'Outils',
      'tools',
      [
        ['integrations', 'Intégrations'],
        ['admin-lab', 'Données de démo'],
      ],
    ],
  ];
  const studio = ['create', 'captures', 'board', 'library', 'ideas', 'shoot', 'scenes'];
  const attr = (id) => (studio.includes(id) ? `data-studio-to="${id}"` : `data-nav="${id}"`);
  const item = ([id, text]) =>
    `<button type="button" class="ws-nav-item" ${attr(id)}><span>${text}</span>${id === 'today' ? '<small class="ac-count" hidden></small>' : ''}</button>`;
  const links = [
    ['home', 'Accueil', 'Shopway'],
    ['settings', 'Paramètres', 'Boutique'],
    ...groups.flatMap(([label, , rows]) => rows.map(([id, text]) => [id, text, label])),
  ];
  // Static, inline 18px glyphs from the supplied navigation reference.
  const glyphs={
    "home": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M5.81299 12.188H12.188M2.81299 7.70599C2.81299 7.07899 2.81299 6.76599 2.89099 6.47599C2.96099 6.21899 3.07599 5.97599 3.23099 5.75999C3.40499 5.51499 3.64799 5.31699 4.13299 4.91999L6.71999 2.80299C7.53199 2.13799 7.93899 1.80599 8.38999 1.67899C8.7889 1.56664 9.21108 1.56664 9.60999 1.67899C10.061 1.80599 10.467 2.13899 11.28 2.80299L13.867 4.91999C14.352 5.31699 14.595 5.51499 14.769 5.75999C14.924 5.97699 15.039 6.21899 15.109 6.47599C15.188 6.76599 15.188 7.07899 15.188 7.70599V11.588C15.188 12.848 15.188 13.478 14.942 13.959C14.7263 14.3822 14.3822 14.7263 13.959 14.942C13.478 15.188 12.848 15.188 11.588 15.188H6.41299C5.15299 15.188 4.52299 15.188 4.04099 14.942C3.61777 14.7263 3.27368 14.3822 3.05799 13.959C2.81299 13.478 2.81299 12.848 2.81299 11.588V7.70599Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path></svg>",
    "board": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M5.0625 7.875C6.6158 7.875 7.875 6.6158 7.875 5.0625C7.875 3.5092 6.6158 2.25 5.0625 2.25C3.5092 2.25 2.25 3.5092 2.25 5.0625C2.25 6.6158 3.5092 7.875 5.0625 7.875Z\" stroke=\"currentColor\" stroke-width=\"1.5\"></path><path d=\"M5.0625 15.75C6.6158 15.75 7.875 14.4908 7.875 12.9375C7.875 11.3842 6.6158 10.125 5.0625 10.125C3.5092 10.125 2.25 11.3842 2.25 12.9375C2.25 14.4908 3.5092 15.75 5.0625 15.75Z\" stroke=\"currentColor\" stroke-width=\"1.5\"></path><path d=\"M12.9375 7.875C14.4908 7.875 15.75 6.6158 15.75 5.0625C15.75 3.5092 14.4908 2.25 12.9375 2.25C11.3842 2.25 10.125 3.5092 10.125 5.0625C10.125 6.6158 11.3842 7.875 12.9375 7.875Z\" stroke=\"currentColor\" stroke-width=\"1.5\"></path><path d=\"M12.9375 15.75C14.4908 15.75 15.75 14.4908 15.75 12.9375C15.75 11.3842 14.4908 10.125 12.9375 10.125C11.3842 10.125 10.125 11.3842 10.125 12.9375C10.125 14.4908 11.3842 15.75 12.9375 15.75Z\" stroke=\"currentColor\" stroke-width=\"1.5\"></path></svg>",
    "shoot": "<svg class=\"ws-icon\" aria-hidden=\"true\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" style=\"stroke-width: 1.5;\"><path stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11.438 2.063v1.5m0 0v10.875m0-10.875H4.312a2.25 2.25 0 0 0-2.25 2.25v6.375a2.25 2.25 0 0 0 2.25 2.25h7.126m0 0v1.5m2.624-1.5c1.036 0 1.876-.84 1.876-1.876V5.439c0-1.036-.84-1.875-1.876-1.875M6.189 9h.562m-.562 0v-.187m0 .187v.188m-.563-2.063v3.75L8.063 9z\"></path></svg>",
    "studio": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M13.1252 11.25V7.45968C13.1252 5.92599 11.0956 5.38086 10.3271 6.70818L7.6734 11.2919C6.90498 12.6192 4.8753 12.0741 4.8753 10.5403V6.75003M12.7503 11.25H13.5003C14.3287 11.25 15.0003 11.9216 15.0003 12.7501V13.5C15.0003 14.3285 14.3287 15.0001 13.5003 15.0001H12.7503C11.9219 15.0001 11.2503 14.3285 11.2503 13.5V12.7501C11.2503 11.9216 11.9219 11.25 12.7503 11.25ZM4.50027 3H5.25024C6.07869 3 6.75027 3.67158 6.75027 4.50003V5.25C6.75027 6.07845 6.07869 6.75003 5.25024 6.75003H4.50027C3.67182 6.75003 3.00024 6.07845 3.00024 5.25V4.50003C3.00024 3.67158 3.67182 3 4.50027 3Z\" stroke=\"currentColor\" stroke-width=\"1.5\"></path></svg>",
    "ideas": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" viewBox=\"0 0 18 18\" color=\"currentColor\"><path stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.65px\" d=\"M9.563 2.813h-5.25a2.25 2.25 0 0 0-2.25 2.25v6.375a2.25 2.25 0 0 0 2.25 2.25h2.176a.75.75 0 0 1 .482.175l1.548 1.298a.75.75 0 0 0 .96.003l1.575-1.304a.75.75 0 0 1 .478-.172h2.156a2.25 2.25 0 0 0 2.25-2.25v-2.25\"></path><path fill=\"currentColor\" d=\"m15.18 3.139-.522-1.359a.437.437 0 0 0-.816 0l-.522 1.359a.75.75 0 0 1-.431.43l-1.359.523a.437.437 0 0 0 0 .816l1.359.522a.75.75 0 0 1 .43.431l.523 1.359a.437.437 0 0 0 .816 0l.522-1.359a.75.75 0 0 1 .431-.43l1.359-.523a.437.437 0 0 0 0-.816l-1.359-.522a.75.75 0 0 1-.431-.431\"></path></svg>",
    "tracking": "<svg class=\"ws-icon\" aria-hidden=\"true\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" style=\"stroke-width: 1.5;\"><path d=\"M15.375 10.7329V11.2449C15.3749 11.6446 15.2682 12.0371 15.0661 12.3819C14.864 12.7267 14.5737 13.0115 14.225 13.2069L13.781 13.4569M2.625 10.7329V11.2449C2.625 12.0589 3.065 12.8089 3.774 13.2069L4.219 13.4569M7.406 2.76392L7.904 2.48692C8.23918 2.29986 8.61665 2.20166 9.0005 2.20166C9.38435 2.20166 9.76182 2.29986 10.097 2.48692L10.594 2.76392M13.781 4.54292L14.226 4.79292C14.5745 4.98846 14.8646 5.27329 15.0666 5.61811C15.2685 5.96294 15.375 6.35532 15.375 6.75492V7.26692M10.594 15.2349L10.097 15.5129C9.76182 15.7 9.38435 15.7982 9.0005 15.7982C8.61665 15.7982 8.23918 15.7 7.904 15.5129L7.406 15.2349M4.219 4.54292L3.774 4.79292C3.42551 4.98846 3.13538 5.27329 2.93344 5.61811C2.7315 5.96294 2.62504 6.35532 2.625 6.75492V7.26692\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M9.84996 6.95718L9.45896 5.94018C9.42359 5.84708 9.36075 5.76693 9.27877 5.71038C9.19679 5.65382 9.09955 5.62354 8.99996 5.62354C8.90037 5.62354 8.80313 5.65382 8.72115 5.71038C8.63917 5.76693 8.57633 5.84708 8.54096 5.94018L8.15096 6.95718C8.04625 7.22853 7.8858 7.47491 7.67997 7.6804C7.47413 7.88589 7.22749 8.04593 6.95596 8.15018L5.93896 8.54118C5.84586 8.57655 5.76571 8.63939 5.70916 8.72137C5.6526 8.80335 5.62231 8.90059 5.62231 9.00018C5.62231 9.09977 5.6526 9.19701 5.70916 9.27899C5.76571 9.36097 5.84586 9.42381 5.93896 9.45918L6.95596 9.84918C7.50496 10.0612 7.93796 10.4952 8.14896 11.0432L8.53996 12.0602C8.57532 12.1533 8.63817 12.2334 8.72015 12.29C8.80213 12.3465 8.89936 12.3768 8.99896 12.3768C9.09855 12.3768 9.19579 12.3465 9.27777 12.29C9.35975 12.2334 9.42259 12.1533 9.45796 12.0602L9.84796 11.0432C9.95255 10.7719 10.1129 10.5256 10.3185 10.3201C10.5242 10.1146 10.7706 9.95455 11.042 9.85018L12.059 9.45918C12.1521 9.42381 12.2322 9.36097 12.2888 9.27899C12.3453 9.19701 12.3756 9.09977 12.3756 9.00018C12.3756 8.90059 12.3453 8.80335 12.2888 8.72137C12.2322 8.63939 12.1521 8.57655 12.059 8.54118L11.042 8.15118C10.7708 8.04636 10.5246 7.88585 10.3193 7.68002C10.114 7.47419 9.9541 7.22861 9.84996 6.95718Z\" fill=\"currentColor\"></path></svg>",
    "library": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M2.99975 6V4.49999C2.99975 3.67157 3.67133 3 4.49975 3H10.4997C11.3282 3 11.9997 3.67157 11.9997 4.49999M2.99975 6H6.13136C6.52919 6 6.91072 6.15803 7.19202 6.43934L8.56332 7.81064C8.84465 8.09197 9.22622 8.25 9.62402 8.25H11.9997M2.99975 6C2.58715 6 2.25269 6.33447 2.25269 6.74707V13.5C2.25269 14.3285 2.92426 15 3.75269 15H14.2527C15.0812 15 15.7527 14.3285 15.7527 13.5V9.00288C15.7527 8.58712 15.4155 8.25 14.9997 8.25M11.9997 4.49999V8.25M11.9997 4.49999H13.4998C14.3282 4.49999 14.9997 5.17157 14.9997 6V8.25M11.9997 8.25H14.9997\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"></path></svg>",
    "create": "<svg class=\"ws-icon\" aria-hidden=\"true\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" style=\"stroke-width: 1.5;\"><path d=\"M11.5476 6.4527V4.10135C11.5476 3.47773 11.2999 2.87966 10.859 2.43869C10.4181 1.99773 9.82003 1.75 9.19645 1.75H4.10118C3.47761 1.75 2.87958 1.99773 2.43865 2.43869C1.99771 2.87966 1.75 3.47773 1.75 4.10135V9.19595C1.75 9.81956 1.99771 10.4176 2.43865 10.8586C2.87958 11.2996 3.47761 11.5473 4.10118 11.5473H6.45236M2.02587 8.9211L2.99874 8.28362C3.38432 8.03102 3.83565 7.89733 4.29659 7.89919C4.75754 7.90105 5.20777 8.03837 5.59131 8.29407L6.16291 8.67447M4.29764 4.49324H4.6895M10.9593 11.3508H11.3512M13.8978 16.25H8.80564C8.18206 16.25 7.58403 16.0023 7.1431 15.5613C6.70217 15.1203 6.45445 14.5223 6.45445 13.8986V8.80196C6.45445 8.17835 6.70217 7.58027 7.1431 7.13931C7.58403 6.69834 8.18206 6.45061 8.80564 6.45061H13.8988C14.5224 6.45061 15.1204 6.69834 15.5614 7.13931C16.0023 7.58027 16.25 8.17835 16.25 8.80196V13.8976C16.25 14.5212 16.0023 15.1193 15.5614 15.5603C15.1204 16.0012 14.5224 16.249 13.8988 16.249M4.88595 4.49324C4.88595 4.59718 4.84467 4.69686 4.77118 4.77035C4.69769 4.84385 4.59802 4.88514 4.49409 4.88514C4.39016 4.88514 4.29049 4.84385 4.217 4.77035C4.14351 4.69686 4.10223 4.59718 4.10223 4.49324C4.10223 4.38931 4.14351 4.28963 4.217 4.21613C4.29049 4.14264 4.39016 4.10135 4.49409 4.10135C4.59802 4.10135 4.69769 4.14264 4.77118 4.21613C4.84467 4.28963 4.88595 4.38931 4.88595 4.49324ZM10.372 9.94002V12.7616L12.5665 11.3508L10.372 9.94002Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>",
    "avatars": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M9.29324 5.29431C9.29324 6.727 8.15462 7.88843 6.75003 7.88843C5.34543 7.88843 4.20679 6.727 4.20679 5.29431C4.20679 3.86162 5.34543 2.7002 6.75003 2.7002C8.15462 2.7002 9.29324 3.86162 9.29324 5.29431Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"></path><path d=\"M6.75005 10.1118C4.58578 10.1118 2.88021 11.2635 1.97847 12.9743C1.37019 14.1283 2.41019 15.3 3.69472 15.3H9.80537C11.0899 15.3 12.1299 14.1283 11.5217 12.9743C10.6199 11.2635 8.91431 10.1118 6.75005 10.1118Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"></path><path d=\"M14.0569 4.5C15.8143 6.25736 15.8143 9.10656 14.0569 10.864M11.9355 6.62132C12.5214 7.20711 12.5214 8.15685 11.9355 8.74265\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path></svg>",
    "references": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M10.7403 9.4502H6.30255M8.384 6.7502H6.30255M10.4729 2.7002H5.7601C4.56146 2.7002 3.6001 3.38788 3.6001 4.52587V12.1502M3.6001 12.1502V13.7459C3.6001 14.6043 4.29597 15.3002 5.15437 15.3002H9.0001H13.4626C13.9803 15.3002 14.4001 14.8804 14.4001 14.3627V13.0137C14.4001 12.5367 14.0135 12.1502 13.5366 12.1502H9.0001H3.6001Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M14.6196 2.8125C16.377 4.56986 16.377 7.41911 14.6196 9.17649M12.4983 4.93382C13.0841 5.51961 13.0841 6.46935 12.4983 7.05515\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path></svg>",
    "scenes": "<svg class=\"ws-icon\" aria-hidden=\"true\" width=\"18px\" height=\"18px\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" color=\"currentColor\"><path d=\"M9.56248 5.8125C11.3198 7.56986 11.3198 10.4191 9.56248 12.1765M7.44116 7.93383C8.02695 8.51961 8.02695 9.46934 7.44116 10.0552\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path><path d=\"M15.3 10.9802V12.7802C15.3 14.172 14.1717 15.3002 12.78 15.3002H10.98M15.3 7.0202V5.2202C15.3 3.82844 14.1717 2.7002 12.78 2.7002H10.98M7.01996 15.3002H5.21996C3.8282 15.3002 2.69995 14.172 2.69995 12.7802V10.9802M2.69995 7.0202V5.2202C2.69995 3.82844 3.8282 2.7002 5.21996 2.7002H7.01996\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path></svg>"
};
  const directGroups=[
    ['Création',['create','board','studio','shoot']],
    ['Bibliothèque',['library','captures','ideas','references']],
    ['Identité',['avatars','scenes']],
    ['Organisation',['today','overview']],
    ['Veille',['tracking','growth']]
  ];
  const symbols={today:'calendar',overview:'layout',create:'studio',board:'grid',studio:'repeat',ideas:'note',shoot:'play',scenes:'media',avatars:'users',
    tracking:'radar',growth:'stats',library:'folder',captures:'download',references:'book'};
  const commerceIcons={dashboard:'bar-chart',analytics:'pie-chart',storefront:'layout',products:'cube',
    marketing:'repeat',orders:'receipt',finance:'wallet',customers:'users',integrations:'code-browser',
    'admin-lab':'code',account:'users'};
  let appIcon;
  const pref='shopway.navigation.v1';
  const defaults=['tag','stats','sales','tools'];
  function preferences(){
    try{
      const data=JSON.parse(localStorage.getItem(pref));
      if(Array.isArray(data?.groups))return data;
    }catch{}
    return {enabled:true,groups:defaults};
  }
  function pinned(options){
    const ids=Array.isArray(options.pins)?options.pins:['create','library','tracking'];
    return links.filter(([id])=>ids.includes(id)&&symbols[id]);
  }
  function navigationSettings(){
    const panel=document.createElement('section');
    panel.className='ws-panel ac-custom';
    const options=preferences();
    panel.innerHTML=`<h2>Navigation</h2>
      <label><input type="checkbox" data-mini-mode ${options.enabled?'checked':''}>Navigation directe</label>
      <p>Les outils de création restent accessibles. Choisis les rubriques supplémentaires à afficher.</p>
      <fieldset><legend>Rubriques supplémentaires</legend>${groups.map(([label,key])=>`<label><input type="checkbox" value="${key}" ${options.groups.includes(key)?'checked':''}>${label}</label>`).join('')}</fieldset>
      <fieldset class="ac-pin-options"><legend>Épinglés dans la barre latérale</legend>
      ${links.filter(([id])=>symbols[id]).map(([id,label])=>`<label><input type="checkbox" data-pin-choice="${id}" ${pinned(options).some(([key])=>key===id)?'checked':''}>${label}</label>`).join('')}</fieldset>`;
    const field=panel.querySelector('fieldset');
    field.hidden=!options.enabled;
    panel.onchange=()=>{
      options.enabled=panel.querySelector('[data-mini-mode]').checked;
      options.groups=Array.from(field.querySelectorAll(':checked'),n=>n.value);
      options.pins=Array.from(panel.querySelectorAll("[data-pin-choice]:checked"),n=>n.dataset.pinChoice);

      localStorage.setItem(pref,JSON.stringify(options));
      field.hidden=!options.enabled;
      active('settings');
    };
    document.querySelector('.studio-api')?.after(panel);
  }
  function switchApp(event){
    const target=event.target.closest('[data-launch],[data-pin]');
    if(!target)return;
    const id=target.dataset.launch||target.dataset.pin;
    const side=event.currentTarget;
    const shell=side.closest('.ws-app');
    if(shell.hasAttribute('data-compact')&&side.querySelector('.ac-collapse').offsetWidth)side.querySelector('.ac-collapse').click();
    side.querySelector(`#ac-menu [data-nav="${id}"],#ac-menu [data-studio-to="${id}"]`)?.click();
  }
  function applyMode(side,dest){
    const options=preferences();
    const quick=side.querySelector('.ac-launch');
    quick.hidden=!options.enabled;
    side.closest('.ws-app').dataset.mini=options.enabled?'direct':'off';
    const menu=side.querySelector('#ac-menu');
    menu.hidden=options.enabled;
    for(const group of menu.querySelectorAll('[data-section]'))group.hidden=options.enabled&&!options.groups.includes(group.dataset.section);
    side.querySelector('.ac-pins')?.remove();
    const pins=pinned(options);
    if(options.enabled){
      const row=(id,symbol)=>{
        const label=({create:'Image & Vidéo',library:'Collection et tunnel',growth:'Performances'})[id]||links.find(r=>r[0]===id)[1];
        return `<button type="button" data-launch="${id}" title="${label}" aria-label="${label}" aria-pressed="${dest===id}">${glyphs[id]||appIcon(symbols[id]||commerceIcons[id]||symbol)}<span>${label}</span></button>`;
      };
      const extra=groups.filter(([,key])=>options.groups.includes(key)).map(([title,key,rows])=>[title,rows.map(([id])=>id),key]);
      const seen=new Set();
      const section=([title,ids,key])=>{
        const items=ids.filter(id=>!seen.has(id)&&seen.add(id));
        return items.length?`<section data-group="${key||ids[0]}"><h3>${title}</h3>${items.map(id=>row(id,key)).join('')}</section>`:'';
      };
      const shortcuts=options.pins?.length?[['Épinglés',pins.map(([id])=>id)]]:[];
      quick.innerHTML=row('home')+[...shortcuts,...extra.filter(([, ,key])=>!defaults.includes(key)),...directGroups,...extra.filter(([, ,key])=>defaults.includes(key))].map(section).join('');
    }
    if(pins.length)menu.insertAdjacentHTML('beforeend',`<section class="ac-pins"><h3>Épinglés</h3>${pins.map(([id,label])=>`<button type="button" data-pin="${id}" aria-pressed="${dest===id}">${appIcon(symbols[id])}${label}</button>`).join('')}</section>`);
    side.addEventListener('click',switchApp);
  }
  function sidebar(icon) {
    appIcon=icon;
    const sections = groups.map(
      ([label, symbol, rows]) => `
      ${symbol === 'tag' ? '<span class="ac-section">Commerce</span>' : ''}
      <details data-section="${symbol}" name="shopway-navigation">
        <summary aria-label="${label}">${icon(symbol)}<span>${label}</span>${icon('chevron-down', 'ac-caret')}</summary>
        <div>${rows.map(item).join('')}</div>
      </details>`
    );
    return `<aside class="ws-sidebar ac-side" id="ws-sidebar" aria-label="Navigation Shopway">
    <div class="ws-sidebar-head">
      <button type="button" class="ws-brand" data-nav="home" aria-label="Accueil Shopway"><span class="ws-brand-mark"></span>Shopway</button>
      <button type="button" class="ac-collapse" aria-label="Réduire le menu" aria-controls="ac-menu" aria-expanded="true">${icon('panel')}</button>
      <button type="button" class="ws-icon-button ws-drawer-close" data-action="close-drawer" aria-label="Fermer le menu">${icon('panel')}</button>
    </div>
    <nav class="ac-launch ac-local" aria-label="Rubriques"></nav>
    <button type="button" class="ac-search" data-ac-search aria-label="Rechercher dans Shopway">${icon('search')}<span>Rechercher</span><kbd>⌘K</kbd></button>
    <nav class="ws-nav" id="ac-menu">
      <button type="button" class="ws-nav-item" data-nav="home" aria-label="Accueil">${icon('home')}<span>Accueil</span></button>
      ${sections.join('')}
    </nav>
    <div class="ws-sidebar-foot ac-foot">
      <button type="button" class="ac-pref" data-nav="settings" aria-label="Paramètres">${icon('settings')}<span>Paramètres</span></button>
      <button type="button" class="ac-owner" data-nav="account" aria-label="Mon compte"><span class="ac-photo" data-ac-photo></span><span data-ac-label>Mon compte</span>${icon('chevron-down')}</button>
    </div>
   </aside><div class="ws-drawer-scrim" data-action="close-drawer"></div>`;
  }
  function toggleMenu(event) {
    const side = event.currentTarget;
    const toggle = side.querySelector('.ac-collapse');
    const summary = event.target.closest('summary');
    const shell = side.closest('.ws-app');
    if (summary && shell.hasAttribute('data-compact') && toggle.offsetWidth) {
      // Selecting a compact group should always reveal its links, even for the current page.
      event.preventDefault();
      summary.parentElement.open = true;
    } else if (!toggle.contains(event.target)) return;
    const compact = shell.toggleAttribute('data-compact');
    if (!compact && !summary) {
      const current = side.querySelector('details:has([aria-current="page"])');
      if (current) current.open = true;
    }
    toggle.setAttribute('aria-expanded', String(!compact));
    toggle.setAttribute('aria-label', compact ? 'Développer le menu' : 'Réduire le menu');
    for (const row of side.querySelectorAll('[aria-label]:not(.ws-brand)')) {
      if (compact) row.title = row.getAttribute('aria-label');
      else row.removeAttribute('title');
    }
  }
  function revealGroup(event) {
    const group = event.target;
    if (!group.open || !group.matches('details')) return;
    if (event.type === 'transitionend' && event.propertyName !== 'grid-template-rows') return;
    const smooth = matchMedia('(prefers-reduced-motion: no-preference)').matches;
    group.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth ? 'smooth' : 'instant' });
  }
  function active(page, tab) {
    const side = document.querySelector('.ac-side');
    if (!side) return;
    side.addEventListener('click', toggleMenu);
    side.addEventListener('toggle', revealGroup, true);
    side.addEventListener('transitionend', revealGroup);
    const dest = page === 'studio' && studio.includes(tab) ? tab : page;
    applyMode(side,dest);
    for (const node of side.querySelectorAll('.ws-nav-item')) {
      const selected = (node.dataset.nav || node.dataset.studioTo) === dest;
      node.classList.toggle('is-active', selected);
      if (selected) {
        node.setAttribute('aria-current', 'page');
        const group = node.closest('details');
        if (group && !group.open) group.open = true;
      } else node.removeAttribute('aria-current');
    }
  }
  function search({ showModal, esc, closeModal }, initial = '') {
    showModal(
      'Rechercher',
      `<div class="ac-find"><input type="search" aria-label="Rechercher un écran" placeholder="Où veux-tu aller ?" value="${esc(initial)}"><div></div></div>`,
      'Shopway'
    );
    const field = document.querySelector('.ac-find input');
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const update = () => {
      const q = norm(field.value).trim();
      const aliases = {
        board: 'créer du contenu dupliquer duplication refaire contenu prompt',
        create: 'muse vidéo ia argolink voix chambre générer',
        studio: 'traduire traduction transcription transcrire script',
        tracking: 'radar veille concurrence influenceurs spyder',
        today: 'calendrier planning',
        avatars: 'marque branding identité',
        library: 'tunnel découvrir inspirations bibliothèque vidéos',
        account: 'nom photo identifiant',
      };
      const found = links.filter((row) => norm(row.join(' ') + ' ' + (aliases[row[0]] || '')).includes(q));
      field.nextElementSibling.innerHTML =
        found
          .map(([id, text, label]) => `<button ${attr(id)}>${text}<small>${label}</small></button>`)
          .join('') || '<p>Aucune rubrique trouvée.</p>';
    };
    field.addEventListener('input', update);
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        field.nextElementSibling.querySelector('button')?.click();
      }
    });
    field.nextElementSibling.onclick = (e) => {
      if (e.target.closest('button')) closeModal();
    };
    update();
    field.focus();
  }
  function create({
    tabs,
    api,
    state,
    esc,
    icon,
    app,
    action,
    choose,
    navigate,
    draw,
    library,
    board,
    modal,
    field,
    toast,
    searchMenu,
  }) {
    let picture, loading;
    const owner = () => state().avatars.find((a) => a.id === 'self');
    const me = () => (state().account.handle ? '@' + state().account.handle : 'Mon compte');
    const personalFace = () => state().portraits.find((p) => p.avatar === 'self')?.image || picture;
    function paintFace() {
      for (const face of document.querySelectorAll('[data-ac-photo]')) {
        const src = personalFace();
        face.innerHTML = src ? `<img src="${esc(src)}" alt="">` : face.closest('.ac-owner') ? '<i class="ac-orb" aria-hidden="true"></i>' : esc(owner().name[0]);
      }
    }
    function sync() {
      const el = document.querySelector('.ac-owner');
      if (!el || !state()) return;
      active(app.page, library.mode);
      const { today, account } = state();
      el.querySelector('[data-ac-label]').textContent = state().account.handle ? me() : owner().name || 'Mon compte';
      const count = document.querySelector('.ac-side .ac-count');
      count.hidden = !today.tasks.length;
      count.textContent = today.done + '/' + today.tasks.length;
      count.setAttribute('aria-label', today.done + ' sur ' + today.tasks.length + ' terminées');
      paintFace();
      if (account.photo && !loading) {
        loading = api('account/photo')
          .then((r) => {
            picture = r.url;
            paintFace();
          })
          .catch(() => {
            loading = null;
          });
      }
    }
    function account() {
      const a = owner();
      const people = state().avatars.filter((a) => a.id !== 'self');
      return `<div class="ac-page ac-profile">
       <h1>Mon compte</h1>
       <section><label class="ac-change" title="Changer de photo"><span class="ac-photo" data-ac-photo></span><input type="file" aria-label="Changer ma photo" accept="image/png,image/webp,image/jpeg" data-photo="self"></label><div><h2>${esc(a.name)}</h2><p>${esc(me())}</p></div><button data-ac-edit>Modifier</button></section>
       <h2>Sélectionner un avatar</h2>
       ${tabs()}
       <h2>Mon espace personnel</h2>
       <section><div><b>${esc(a.niche)}</b><p>${esc(a.tone)}</p></div><button data-ac-personal>Mon profil éditorial</button></section>
       <div class="ac-line"><h2>Avatars IA</h2><button data-cr="new-avatar">${icon('plus')} Ajouter</button></div>
       ${people
         .map((p) => {
           const photo =
             state().portraits.find((r) => r.avatar === p.id)?.image ||
             (['lio', 'chanel'].includes(p.id) ? '/public/assets/shopway/' + p.id + '.svg' : '');
           return `<section><span class="ac-photo">${photo ? '<img alt="" src="' + esc(photo) + '">' : esc(p.name[0])}</span><div><b>${esc(p.name)}</b><p>${esc(p.niche)}</p></div><button data-ac-person="${esc(p.id)}">Gérer ${icon('chevron-right')}</button></section>`;
         })
         .join('')}
       <button class="ac-theme" data-ac-theme>${icon('moon')} Changer de thème</button>
       <div data-ac-privacy></div>
       </div>`;
    }
    const stats = { metric: 'saved', period: 7, who: '', end: '' };
    const metrics = [
      ['saved', 'Vidéos'],
      ['created', 'Idées'],
      ['tasks', 'Tâches terminées'],
    ];
    function chart() {
      const d = state(),
        end = stats.end || d.today.day;
      const days = Array.from({ length: stats.period }, (_, i) =>
        new Date(Date.parse(end) - (stats.period - i - 1) * 86400000).toISOString().slice(0, 10)
      );
      const paris = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' });
      const rows =
        stats.metric === 'saved'
          ? d.sources.filter((x) => x.platform !== 'Texte')
          : stats.metric === 'created'
            ? d.editorial.ideas
            : d.today.schedule.filter((t) => t.status === 'done');
      const values = days.map(() => 0);
      for (const r of rows) {
        if (stats.who && stats.who !== r.avatar) continue;
        const stamp = r.consentAt || r.created;
        const date = stats.metric === 'tasks' ? r.day : stamp && paris.format(new Date(stamp));
        const i = days.indexOf(date);
        if (i !== -1) values[i]++;
      }
      const top = Math.max(1, ...values),
        total = values.reduce((a, b) => a + b, 0);
      const label =
        stats.metric === 'saved'
          ? 'Vidéos enregistrées'
          : stats.metric === 'created'
            ? 'Idées ajoutées'
            : 'Tâches terminées par échéance';
      const opts = (rows, key) =>
        rows
          .map(
            ([value, name]) =>
              `<option value="${esc(String(value))}" ${String(value) === String(key) ? 'selected' : ''}>${esc(name)}</option>`
          )
          .join('');
      return `<div class="ac-filters"><div>${metrics.map(([k, label]) => `<button aria-pressed="${stats.metric === k}" data-metric="${k}">${label}</button>`).join('')}</div>
       <select aria-label="Période" data-stat="period">${opts(
         [7, 14, 30].map((n) => [n, n + ' jours']),
         stats.period
       )}</select>
       <input aria-label="Fin de période" data-stat="end" type="date" min="2000-01-01" max="${d.today.day}" value="${end}">
       <select aria-label="Filtrer par profil" data-stat="who">${opts([['', 'Tous les profils'], ...d.avatars.map((a) => [a.id, a.name])], stats.who)}</select></div>
       <section class="ac-chart"><div class="ac-line"><b>${label}</b><strong>${total}</strong></div>
       ${total ? `<div class="ac-bars">${days.map((day, i) => `<div title="${day} · ${values[i]}" aria-label="${day} · ${values[i]}"><b>${values[i] || ''}</b><i style="height:${Math.round((92 * values[i]) / top)}px"></i><small>${stats.period < 15 || i % 5 === 0 ? day.slice(-2) : ''}</small></div>`).join('')}</div>` : `<div class="ac-null"><b>Aucune activité sur cette période</b><button ${attr(stats.metric === 'saved' ? 'board' : stats.metric === 'created' ? 'ideas' : 'today')}>${stats.metric === 'saved' ? 'Ajouter une vidéo' : stats.metric === 'created' ? 'Ouvrir les idées' : 'Voir mes tâches'} ${icon('chevron-right')}</button></div>`}
       <small>${days[0].split('-').reverse().join('/')} – ${end.split('-').reverse().join('/')}</small></section>`;
    }
    function home() {
      const d = state(),
        a = owner();
      const social = `<div class="ac-net">${['videos-block-tiktok', 'instagram', 'youtube'].map((n) => `<img alt="" src="/public/assets/social/${n}.png">`).join('')}</div>`;
      const mini = `<div class="ac-demo"><span class="ac-photo" data-ac-photo></span><span>${icon('users')} ${d.competitors.length}</span><span>${icon('media')} ${d.tracking.items.length}</span></div>`;
      const colors = `<div class="ac-colors"><span>${icon('grid')} Tableau</span><span>${icon('book')} Script</span><i></i><i></i><i></i><i></i></div>`;
      const tiles = [
        [
          'tracking',
          'Suivre tes concurrents',
          'Compare les contenus organiques et les publicités de tes comptes suivis.',
          'Ouvrir le tracking',
          social,
        ],
        [
          'account',
          'Gérer tes profils',
          'Retrouve ton espace et les avatars que tu gères depuis ton compte.',
          'Mes profils',
          mini,
        ],
        [
          'board',
          'Dupliquer un contenu',
          'Organise tes miniatures et adapte un script à ton audience.',
          'Ouvrir le tableau',
          colors,
        ],
        [
          'today',
          'Organiser ta journée',
          'Retrouve tes priorités et ton calendrier de création.',
          'Mes tâches',
          `<div class="ac-demo">${icon('calendar')} ${d.today.done} / ${d.today.tasks.length} tâches</div>`,
        ],
      ];
      return `<div class="ac-page ac-home">
        <h1>${a.name === 'Moi' ? 'Bienvenue sur Shopway' : 'Bonjour, ' + esc(a.name)}</h1>
        <form class="ac-prompt"><button type="button" data-studio-to="board" aria-label="Ouvrir le tableau">${icon('plus')}</button><input required aria-label="Rechercher ou ajouter une vidéo" placeholder="Colle un lien vidéo ou cherche un outil…"><button aria-label="Continuer">${icon('arrow-up-right')}</button></form>
        <div class="ac-line"><h2>À suivre</h2><div><button data-slide="-1" aria-label="Précédent">${icon('chevron-right')}</button><button data-slide="1" aria-label="Suivant">${icon('chevron-right')}</button></div></div>
        <div class="ac-tiles">${tiles.map(([id, title, copy, cta, art]) => `<article><div class="ac-art">${art}</div><b>${title}</b><p>${copy}</p><button ${attr(id)}>${cta}</button></article>`).join('')}</div>
        <div class="ac-insights">${chart()}</div>
      </div>`;
    }
    function mount() {
      sync();
      const page = document.querySelector('.ac-page');
      if (!page) return;
      if (app.page === 'account') window.shopwayPrivate?.controls();
      const insights = page.querySelector('.ac-insights');
      const rail = page.querySelector('.ac-tiles');
      const back = page.querySelector('[data-slide="-1"]'),
        next = page.querySelector('[data-slide="1"]');
      const dots = () => {
        back.disabled = rail.scrollLeft < 2;
        next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      };
      if (rail) {
        dots();
        rail.onscroll = dots;
      }
      page.addEventListener('click', (e) => {
        const el = e.target.closest('button');
        if (!el) return;
        const t = el.dataset;
        if (app.page === 'home' && (t.studioTo === 'board' || t.nav === 'tracking')) choose('self');
        if (t.slide)
          rail.scrollBy({ left: +t.slide * (rail.firstElementChild.offsetWidth + 16), behavior: 'smooth' });
        if (t.metric) {
          stats.metric = t.metric;
          insights.innerHTML = chart();
        }
        if (t.acEdit != null)
          modal(
            'Mon compte',
            'identity',
            field('Nom', 'name', owner().name, { maxlength: 50 }) +
              field('Identifiant sans @', 'handle', state().account.handle, { required: false })
          );
        if (t.acPersonal != null || t.acPerson) {
          choose(t.acPerson || 'self');
          navigate('avatars');
        }
        if (t.acTheme != null) document.querySelector('[data-action=toggle-theme]').click();
      });
      page.onchange = (e) => {
        const k = e.target.dataset.stat;
        if (k && e.target.checkValidity()) {
          stats[k] = k === 'period' ? Number(e.target.value) : e.target.value;
          insights.innerHTML = chart();
        }
      };
      const prompt = page.querySelector('form');
      if (prompt)
        prompt.onsubmit = async (e) => {
          e.preventDefault();
          const q = prompt.querySelector('input').value.trim();
          if (!/^https?:/i.test(q)) return searchMenu(q);
          choose('self');
          try {
            await board.fromHome(q);
          } catch (err) {
            toast(err.message, 'error');
          }
        };
    }
    return { account, home, mount, sync };
  }
  return { sidebar, active, search, create, navigationSettings };
})();

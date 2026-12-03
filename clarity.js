/*
 * Microsoft Clarity: gravações, mapas de calor e os eventos do funil da página de vendas.
 * Uso: <script src="clarity.js" data-pagina="vendas" defer></script>
 * Eventos: pagina_<nome>, viu_bonus, viu_preco, clicou_comprar, ligou_som_vsl, assistiu_video_pratica
 * Tags: pagina, variante (19,90 ou 37), utm_*, origem, botao_comprar
 * viu_preco e clicou_comprar também vão para o painel (contador por anúncio, sem cookie nem dado pessoal).
 */
(function () {
  if (/claude|localhost|127\.0\.0\.1/.test(location.hostname)) return; // não grava pré-visualização

  var PROJETO = 'znfttyc84y'; // Clarity > Página de vendas - receitas
  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', PROJETO);

  var script = document.currentScript;
  var pagina = (script && script.getAttribute('data-pagina')) || 'outra';
  var q = new URLSearchParams(location.search);

  clarity('set', 'pagina', pagina);
  clarity('set', 'variante', q.get('v') === '37' ? '37' : '19,90');
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
    var v = q.get(k);
    if (v) clarity('set', k, v.slice(0, 100));
  });
  if (q.get('fbclid')) clarity('set', 'origem', 'meta');
  clarity('event', 'pagina_' + pagina);

  if (pagina !== 'vendas') return;

  var PAINEL = 'https://painel.vicecorta.tech/api/eventos';
  var feitos = {};
  function evento(nome) {
    if (feitos[nome]) return; // cada evento conta uma vez por visita
    feitos[nome] = true;
    clarity('event', nome);
    if ((nome === 'viu_preco' || nome === 'clicou_comprar') && navigator.sendBeacon) {
      try {
        navigator.sendBeacon(PAINEL, JSON.stringify({ evento: nome, utm_content: q.get('utm_content'), utm_term: q.get('utm_term') }));
      } catch (e) { /* o painel fora do ar não atrapalha a página */ }
    }
  }

  function iniciar() {
    if ('IntersectionObserver' in window) {
      [['o-que-vem', 'viu_bonus'], ['oferta', 'viu_preco']].forEach(function (par) {
        var el = document.getElementById(par[0]);
        if (!el) return;
        var obs = new IntersectionObserver(function (e) {
          if (e[0].isIntersecting) { evento(par[1]); obs.disconnect(); }
        }, { rootMargin: '0px 0px -40% 0px' }); // conta quando a seção chega a 60% da tela
        obs.observe(el);
      });
    }
    document.querySelectorAll('.js-buy').forEach(function (a) {
      a.addEventListener('click', function () {
        var onde = a.closest('#sticky') ? 'fixo' : a.closest('.hero') ? 'topo' : a.closest('#oferta') ? 'oferta' : a.closest('#o-que-vem') ? 'bonus' : 'outro';
        clarity('set', 'botao_comprar', onde);
        evento('clicou_comprar');
      });
    });
    var som = document.getElementById('vsl-sound');
    if (som) som.addEventListener('click', function () { evento('ligou_som_vsl'); });
    document.querySelectorAll('figure video').forEach(function (v) {
      v.addEventListener('play', function () { evento('assistiu_video_pratica'); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const number = n => String(n).padStart(2, '0');

const header = $('#header');
const menu = $('.menu');
const navLinks = all('.nav a');
const sections = navLinks.map(link => $(link.hash));
const languageButton = $('.language');
const languages = $('#languages');
const viewer = $('#viewer');
const large = $('.large');
const shots = all('.shot');
const scenes = all('.scene');

let language = 'tr';
let cover = 0;
let slide = 0;
const localize = (tr,en) => language === 'en' ? en : tr;

function toggleMenu(show) {
  header.classList.toggle('open',show);
  menu.setAttribute('aria-expanded',String(show));
}
function toggleLanguages(show) {
  languages.hidden = !show;
  languageButton.setAttribute('aria-expanded',String(show));
}
menu.addEventListener('click', () => {
  toggleLanguages(false);
  toggleMenu(!header.classList.contains('open'));
  if (header.classList.contains('open')) $('.nav a:not(.home)')?.focus({preventScroll:true});
});
languageButton.addEventListener('click', () => {
  toggleMenu(false);
  toggleLanguages(languages.hidden);
});
document.addEventListener('click', event => {
  if (!event.target.closest('.locales')) toggleLanguages(false);
  if (!event.target.closest('.menu')) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.locales')) toggleLanguages(false);
  if (!event.target.closest('.nav,.menu')) toggleMenu(false);
});

function refreshNav() {
  header.classList.toggle('scrolled',window.scrollY > 32);
  const last = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3;
  let current = last ? sections.length - 1 : 0;
  if (!last) sections.forEach((section,i) => {
    if (section.getBoundingClientRect().top <= Math.min(180,innerHeight * .33)) current = i;
  });
  navLinks.forEach((link,i) => {
    if (current === i) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',refreshNav,{passive:true});
window.addEventListener('resize',() => {
  if (window.innerWidth > 800) toggleMenu(false);
  refreshNav();
});
window.addEventListener('pageshow',refreshNav);

// Retain the original Turkish text when switching the page back from English.
const strings = [
  ...all('[data-en]').map(el => [el,'textContent',el.textContent,el.dataset.en]),
  ...all('[data-label]').map(el => [el,'aria-label',el.getAttribute('aria-label'),el.dataset.label]),
  ...all('[data-alt]').map(el => [el,'alt',el.alt,el.dataset.alt])
];
function setLanguage(value) {
  language = value === 'en' ? 'en' : 'tr';
  document.documentElement.lang = language;
  for (const [el,field,tr,en] of strings) {
    if (field === 'textContent') el.textContent = localize(tr,en);
    else el.setAttribute(field,localize(tr,en));
  }
  $('.language span').textContent = language.toUpperCase();
  all('[data-lang]').forEach(item => item.setAttribute('aria-pressed',String(item.dataset.lang === language)));
  selectStill(slide);
  refreshNav();
}
all('[data-lang]').forEach(button => button.addEventListener('click', () => {
  setLanguage(button.dataset.lang);
  try { localStorage.setItem('lothera-language',language); } catch { /* Private browsing */ }
  toggleLanguages(false);
  languageButton.focus({preventScroll:true});
}));

const frames = all('.frame');
function moveCover(delta) {
  cover = (cover + delta + scenes.length) % scenes.length;
  frames.forEach((el,i) => el.setAttribute('aria-pressed',String(cover === i)));
  scenes.forEach((el,i) => el.classList.toggle('shown',i === cover));
}
frames.forEach((el,i) => el.addEventListener('click',() => moveCover(i - cover)));

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const features = all('.mechanic');
function expandFeature(button) {
  features.forEach(item => {
    item.setAttribute('aria-expanded',String(item===button));
    item.querySelector('.feature-copy').setAttribute('aria-hidden',String(item!==button));
  });
}
features.forEach(button => {
  button.addEventListener('click',() => expandFeature(button));
  button.addEventListener('pointerenter',event => {
    if (event.pointerType === 'mouse' && matchMedia('(min-width:801px)').matches) expandFeature(button);
  });
  button.addEventListener('keydown',event => {
    if (!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const direction = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
    const next = features[(features.indexOf(button)+direction+features.length)%features.length];
    next.focus({preventScroll:true});
    expandFeature(next);
  });
});

function easeInImage(el) {
  if (motion.matches || !el.animate) return;
  el.getAnimations().filter(a=>a.id==='photo-in').forEach(a=>a.cancel());
  el.animate([{opacity:.35,scale:1.055},{opacity:1,scale:1}],
             {id:'photo-in',duration:480,easing:'cubic-bezier(.22,.7,.25,1)'});
}

function selectStill(index) {
  slide = (index + shots.length) % shots.length;
  const item=shots[slide];
  const stage=$('.zoom img');
  const source=item.querySelector('img').src;
  if (stage.src!==source) {
    stage.src=source;
    easeInImage(stage);
  }
  stage.alt=item.querySelector('span').textContent;
  $('.shot-info b').textContent=number(slide + 1) + ' / ' + number(shots.length);
  $('.shot-info span').textContent=stage.alt;
  shots.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===slide)));
}
function showShot(index) {
  selectStill(index);
  const selected = shots[slide];
  large.src = selected.querySelector('img').src;
  easeInImage(large);
  large.alt = selected.querySelector('span').textContent;
  $('#caption').textContent = large.alt;
  $('.viewer-controls span').textContent = number(slide+1) + ' / ' + number(shots.length);
}
shots.forEach((shot,i) => shot.addEventListener('click',() => selectStill(i)));
$('.navigation .prev').addEventListener('click',()=>selectStill(slide-1));
$('.navigation .next').addEventListener('click',()=>selectStill(slide+1));
$('.zoom').addEventListener('click',() => {
  showShot(slide);
  viewer.showModal();
});
$('#viewer .prev').addEventListener('click',() => showShot(slide-1));
$('#viewer .next').addEventListener('click',() => showShot(slide+1));
$('.close').addEventListener('click',() => viewer.close());
viewer.addEventListener('click',event => {
  if (event.target === viewer) viewer.close();
});
function swipe(el,advance) {
  let start;
  el.addEventListener('touchstart',e => {
    start = e.touches.length === 1 && !e.target.closest('a,button:not(.zoom)') ? e.touches[0] : null;
  },{passive:true});
  el.addEventListener('touchend',e => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)*1.6) advance(dx < 0 ? 1 : -1);
  },{passive:true});
}
swipe($('.hero'),moveCover);
swipe($('.zoom'),delta => selectStill(slide+delta));
swipe(large,delta => showShot(slide+delta));

document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && !viewer.open) {
    if (!languages.hidden) {toggleLanguages(false); languageButton.focus();}
    if (header.classList.contains('open')) {toggleMenu(false); menu.focus();}
  }
  if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  const delta = event.key === 'ArrowLeft' ? -1 : 1;
  if (viewer.open) {
    showShot(slide+delta);
  } else if (window.scrollY < innerHeight * .4 && languages.hidden && !header.classList.contains('open')) {
    moveCover(delta);
  } else if ($('.nav a[href="#galeri"]').hasAttribute('aria-current')) {
    selectStill(slide+delta);
  }
});

let preference;
try { preference = localStorage.getItem('lothera-language'); } catch { /* Storage is optional. */ }
setLanguage(preference);

// Animate only on entry. Return to the initial state after scrolling back above a section.
const hero=$('.hero');
const title=$('.title-block');
const backdrop=$('.scenes');
let raf=0;
function updateDepth() {
  raf=0;
  const amount=Math.min(1,Math.max(0,scrollY/hero.offsetHeight));
  title.style.transform='translateY('+(-amount*42)+'px) scale('+(1-amount*.32)+')';
  title.style.opacity=Math.max(0,1-amount*1.7);
  backdrop.style.transform='translateY('+(amount*14)+'%) scale('+(1+amount*.16)+')';
}
function trackDepth() { if(!raf) raf=requestAnimationFrame(updateDepth); }
let observer;
function configureMotion() {
  observer?.disconnect();
  cancelAnimationFrame(raf);
  raf=0;
  window.removeEventListener('scroll',trackDepth);
  window.removeEventListener('resize',trackDepth);
  document.documentElement.classList.remove('motion');
  title.removeAttribute('style');
  backdrop.removeAttribute('style');
  if(motion.matches) return;
  if ('IntersectionObserver' in window) {
    observer=new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) entry.target.classList.add('arrived');
        else if(entry.boundingClientRect.top>=innerHeight*.91) entry.target.classList.remove('arrived');
      }
    },{rootMargin:'0px 0px -7% 0px'});
    all('[data-reveal]').forEach(el=>observer.observe(el));
    document.documentElement.classList.add('motion');
  }
  window.addEventListener('scroll',trackDepth,{passive:true});
  window.addEventListener('resize',trackDepth);
  trackDepth();
}
motion.addEventListener('change',configureMotion);
configureMotion();

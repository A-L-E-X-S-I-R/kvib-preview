'use strict'
const $ = selector => document.querySelector(selector)
const all = selector => Array.from(document.querySelectorAll(selector))

const menu = $('#menu')
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  $('header').classList.toggle('open', open)
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true')
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('header').classList.contains('open')) {
    setMenu(false)
    menu.focus()
  }
})
document.addEventListener('click', e => {
  if (!e.target.closest('header')) setMenu(false)
})
matchMedia('(min-width: 951px)').addEventListener('change', () => setMenu(false))

function onSwipe(area, callback) {
  let start
  area.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null
  }, {passive:true})
  area.addEventListener('touchend', e => {
    if (!start || window.visualViewport?.scale > 1) return
    const end = e.changedTouches[0]
    const dx = end.clientX - start.clientX
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - start.clientY)) {
      callback(dx > 0 ? -1 : 1)
    }
    start = null
  })
}

if ($('.gallery')) {
  const slides = all('.slide')
  let current = 0
  function move(delta) {
    current = (current + delta + slides.length) % slides.length
    slides.forEach((s,i) => s.setAttribute('aria-hidden', String(current !== i)))
    $('#position').textContent = String(current+1).padStart(2, '0')
    $('.counter').style.setProperty('--progress', (current+1) / slides.length)
  }
  $('#prev').onclick = () => move(-1)
  $('#next').onclick = () => move(1)
  onSwipe($('.gallery'), move)
}

const reader = $('#reader')
if (reader) {
  const books = JSON.parse($('#books').textContent)
  const number = $('#number')
  const paper = $('.paper')
  const page = $('.paper img')
  const scales = [1, 1.5, 2, 3, 4]
  let book, index, zoom

  function resize(level) {
    zoom = Math.min(Math.max(0,level),scales.length-1)
    $('#smaller').disabled = zoom === 0
    $('#bigger').disabled = zoom === scales.length-1
    if (!page.naturalWidth) return
    const fit = Math.min(paper.clientWidth / page.naturalWidth, paper.clientHeight / page.naturalHeight)
    page.style.width = Math.floor(page.naturalWidth * fit * scales[zoom]) + 'px'
    paper.scrollLeft = (paper.scrollWidth - paper.clientWidth) / 2
    paper.scrollTop = 0
  }
  new ResizeObserver(() => { if (reader.open) resize(zoom) }).observe(paper)
  function show(n) {
    index = Math.max(0, Math.min(n, book.pages-1))
    number.value = index+1
    $('#back').disabled = index === 0
    $('#forward').disabled = index === book.pages-1
    page.alt = `${book.title} — страница ${index+1} из ${book.pages}`
    $('#reading-status').textContent = page.alt
    page.style.visibility = 'hidden'
    page.onload = () => {
      resize(zoom)
      page.style.visibility = 'visible'
    }
    page.onerror = () => {
      page.alt = 'Страница не загрузилась. Скачайте PDF кнопкой в верхней панели.'
      page.style.visibility = 'visible'
    }
    page.src = book.prefix + index + '.webp'
  }
  function openBook(id, initial = 0) {
    book = books[id]
    zoom = 0
    $('#publication').textContent = book.title
    $('#download').href = book.file
    $('#download').download = book.title + '.pdf'
    $('#total').textContent = number.max = book.pages
    reader.showModal()
    show(initial)
    paper.focus()
  }
  all('[data-read]').forEach(button => button.onclick = () => openBook(+button.dataset.read))
  number.onfocus = () => number.select()
  number.onchange = () => {
    const n = Number(number.value)
    if (number.value && Number.isInteger(n) && n !== index+1) show(n-1)
    else number.value = index+1
  }
  $('#back').onclick = () => show(index-1)
  $('#forward').onclick = () => show(index+1)
  $('#bigger').onclick = () => resize(zoom+1)
  $('#smaller').onclick = () => resize(zoom-1)
  $('#exit').onclick = () => reader.close()
  reader.onkeydown = e => {
    if (e.target === number) {
      if (e.key === 'Enter') paper.focus()
      return
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const commands = {
      ArrowRight: () => $('#forward').click(), ArrowLeft: () => $('#back').click(),
      Home: () => show(0), End: () => show(book.pages-1),
      '+': () => resize(zoom+1), '-': () => resize(zoom-1)
    }
    if (Object.hasOwn(commands,e.key)) {
      e.preventDefault()
      commands[e.key]()
    }
  }
  onSwipe(paper, delta => { if (!zoom) show(index+delta) })
  const deepLink = location.hash.match(/^#kvib-([0-9]+)$/)
  if (deepLink) {
    openBook(0, Number(deepLink[1])-1)
    reader.addEventListener('close', () => history.replaceState(null,'',location.href.split('#')[0]), {once:true})
  }
}
if (location.protocol === 'file:') {
  // Chrome may ignore download for a local file. Keep the site open beside its PDF viewer.
  all('a[download]').forEach(a => {
    a.target = '_blank'
    a.rel = 'noopener'
  })
}

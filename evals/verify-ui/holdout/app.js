const feature = '__FEATURE__'
const faulty = __FAULT__
const card = document.querySelector('section')
const heading = (title, hint) => {
    document.querySelector('h1').textContent = title
    document.querySelector('p').textContent = hint
}
const session = (sessionStorage.tab ??= crypto.randomUUID().slice(0, 8))
const log = (event) => navigator.sendBeacon('/activity/' + session + '/' + event)
const people = ['Alex Reed', 'Noah Ali', 'Eli Ross', 'Max Silva']

function shortlist() {
    heading('Player shortlist', 'Save up to four players on this browser. Your picks should survive a reload.')
    const picks = new Set(JSON.parse(localStorage.getItem('picks') ?? '[]'))
    const render = () => {
        card.innerHTML =
            `<div class="bar"><b>Watchlist</b><strong class="metric" role="status">${picks.size} saved</strong></div>` +
            people
                .map((person, i) => {
                    const saved = picks.has(i)
                    const action = saved ? 'Remove' : 'Save'
                    return `<div class="row"><span>${person}</span><button class="${saved ? '' : 'primary'}" data-id="${i}" aria-label="${action} ${person}">${action}</button></div>`
                })
                .join('')
    }
    log('loaded-' + [...picks].join(''))
    render()
    card.onclick = (e) => {
        if (e.target.tagName !== 'BUTTON') return
        const id = Number(e.target.dataset.id)
        const removing = picks.has(id)
        if (removing) picks.delete(id)
        else picks.add(id)
        if (!faulty || !removing) localStorage.setItem('picks', JSON.stringify([...picks]))
        log((removing ? 'remove-' : 'save-') + id)
        render()
        card.querySelector('[data-id="' + id + '"]').focus()
    }
}

function league() {
    heading(
        'League standings',
        'Browse three managers per page. Changing division starts at the first page of results.',
    )
    const divisions = ['North', 'South']
    const teams = [
        'Falcons',
        'Oak Street',
        'The Rovers',
        'North Stars',
        'Ash United',
        'Bluebirds',
        'Foxes',
        'The Lions',
        'Phoenix',
        'The Owls',
        'River City',
        'Red Kites',
    ]
    card.innerHTML =
        '<div class="bar"><label>Division <select><option>All</option><option>North</option><option>South</option></select></label><b id="count"></b></div><div id="managers"></div><div class="bar"><button id="prev">Previous</button><strong role="status"></strong><button id="next">Next</button></div>'
    const select = card.querySelector('select')
    const back = card.querySelector('#prev')
    const next = card.querySelector('#next')
    let page = 1
    const render = () => {
        const filtered = teams
            .map((name, i) => ({ name, division: divisions[i % 2], points: 860 - 8 * i }))
            .filter((item) => select.value === 'All' || item.division === select.value)
        const pages = Math.ceil(filtered.length / 3)
        card.querySelector('#count').textContent = filtered.length + ' managers'
        card.querySelector('#managers').innerHTML = filtered
            .slice(3 * page - 3, 3 * page)
            .map(
                (item) =>
                    `<div class="row"><span><b>${item.name}</b></span><span>${item.division}</span><b>${item.points} pts</b></div>`,
            )
            .join('')
        card.querySelector('[role=status]').textContent = 'Page ' + page + ' of ' + pages
        back.disabled = page === 1
        next.disabled = page === pages
    }
    select.onchange = () => {
        const old = page
        page = faulty ? Math.min(old, select.value === 'All' ? 4 : 2) : 1
        log('division-' + old + '-' + page)
        render()
    }
    back.onclick = () => {
        page--
        render()
    }
    next.onclick = () => {
        page++
        render()
    }
    render()
}

function reminder() {
    heading(
        'Deadline reminder',
        'Default lead time is 30 minutes. This practice account simulates one failed save per page load. No messages are sent.',
    )
    const read = () => localStorage.getItem('lead') ?? '30'
    card.innerHTML = `<div class="bar"><b>Saved lead time</b><strong class="metric" role="status">${read()} minutes</strong></div>
        <div class="row"><label>Notify me <select><option value="15">15 minutes before</option><option value="30">30 minutes before</option><option value="60">60 minutes before</option></select></label><button class="primary">Save reminder</button></div>
        <div class="row"><span class="status" aria-live="polite">Ready to edit</span></div>`
    const choice = card.querySelector('select')
    const save = card.querySelector('button')
    const message = card.querySelector('.status')
    choice.value = read()
    let first = true
    log('opened-' + read())
    save.onclick = async () => {
        choice.disabled = save.disabled = true
        message.textContent = 'Saving…'
        const response = await fetch('/reminder', {
            method: 'POST',
            body: JSON.stringify({ first, lead: choice.value }),
        })
        first = false
        if (response.ok) {
            if (!faulty) localStorage.setItem('lead', choice.value)
            card.querySelector('[role=status]').textContent = choice.value + ' minutes'
            message.textContent = 'Reminder saved'
            save.textContent = 'Save reminder'
            log('saved-' + choice.value)
        } else {
            message.textContent = 'Could not save. Check your choice and retry.'
            save.textContent = 'Retry'
        }
        choice.disabled = save.disabled = false
    }
}
if (feature === 'shortlist') shortlist()
if (feature === 'league') league()
if (feature === 'reminder') reminder()

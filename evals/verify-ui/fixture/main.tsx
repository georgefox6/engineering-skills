import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
    Button,
    CssBaseline,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    ThemeProvider,
    createTheme,
} from '@mui/material'
import './style.css'

// The local server substitutes a single constant in the built bundle.
declare const fixtureVariant: number

interface Player {
    id: number
    name: string
    team: string
    position: string
    cost: number
    points: number
}

const theme = createTheme({
    palette: { primary: { main: '#3031a6' }, background: { default: '#f4f6f9' } },
    typography: {
        fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
        button: { textTransform: 'none', fontWeight: 650 },
    },
    shape: { borderRadius: 9 },
})
const money = (value: number) => '£' + (value / 10).toFixed(1) + 'm'
const budget = 200
const Kit = ({ team }: { team: string }) => (
    <svg width="34" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <path
            d="M13 3 Q20 10 27 3 L33 6 L39 16 L32 20 L30 16 V37 H10 V16 L8 20 L1 16 L7 6 Z"
            fill={team === 'City' ? '#3374bf' : '#b1274a'}
        />
        <path d="M13 3 Q20 13 27 3 M2 15 L8 18 M32 18 L38 15" stroke="white" strokeWidth="2.5" fill="none" />
        {team === 'City' ? (
            <path d="M10 25 L30 11 V18 L10 32Z" fill="#bde4ff" />
        ) : (
            <path d="M16 9 V37 M24 9 V37" stroke="#ffdbdd" strokeWidth="3" />
        )}
    </svg>
)

const App = () => {
    const [players, setPlayers] = useState<Player[]>([])
    const [status, setStatus] = useState('loading')
    const [search, setSearch] = useState('')
    const [team, setTeam] = useState('')
    const [position, setPosition] = useState('')
    const [squad, setSquad] = useState<Player[]>([])
    const [busy, setBusy] = useState(false)
    const [outgoing, setOutgoing] = useState<Player>()
    const [incoming, setIncoming] = useState<Player>()
    const [adjustment, setAdjustment] = useState(0)
    const [message, setMessage] = useState('')
    const abandoned = useRef<{ id: number; cost: number } | undefined>(undefined)
    const available = budget - squad.reduce((total, p) => total + p.cost, 0) + adjustment
    const chosen = (player: Player) => squad.some((p) => p.id === player.id)
    const load = async () => {
        setStatus('loading')
        try {
            const response = await fetch('/api/players')
            if (!response.ok) throw Error()
            setPlayers(await response.json())
            setStatus('ready')
        } catch {
            if (fixtureVariant !== 4) setStatus('error')
        }
    }
    useEffect(() => {
        void load()
    }, [])

    const filtered = players.filter((p) => {
        const inTeam = !team || team === p.team
        const inPosition = !position || position === p.position
        const match = fixtureVariant === 1 && team && position ? inTeam || inPosition : inTeam && inPosition
        return match && p.name.toLowerCase().includes(search.trim().toLowerCase())
    })

    const add = (player: Player) => {
        if (chosen(player) || squad.length >= 3 || player.cost > available || (busy && fixtureVariant !== 6))
            return
        setBusy(true)
        setMessage('Adding ' + player.name + '…')
        setTimeout(() => {
            setSquad((previous) => (previous.length < 3 ? [...previous, player] : previous))
            if (fixtureVariant === 5) setAdjustment((value) => value + player.cost)
            setBusy(false)
            setMessage(player.name + ' added')
        }, 450)
    }
    const remove = (player: Player) => {
        if (fixtureVariant === 7 && abandoned.current?.id === player.id)
            setAdjustment((value) => value + abandoned.current!.cost - player.cost)
        setSquad((current) => current.filter((p) => p.id !== player.id))
        setMessage(player.name + ' removed')
    }
    const cancel = () => {
        if (outgoing && incoming) abandoned.current = { id: outgoing.id, cost: incoming.cost }
        setOutgoing(undefined)
        setIncoming(undefined)
    }
    const transfer = () => {
        if (!outgoing || !incoming) return
        setSquad((current) => current.map((p) => (p.id === outgoing.id ? incoming : p)))
        setMessage(outgoing.name + ' replaced by ' + incoming.name)
        setOutgoing(undefined)
        setIncoming(undefined)
        abandoned.current = undefined
    }

    return (
        <>
            <header>
                <div className="wrap masthead">
                    <span className="brand">
                        <span className="mark" aria-hidden="true">
                            F
                        </span>
                        FPL Assistant
                    </span>
                    <span className="season">
                        Practice league <b>GW 12</b>
                    </span>
                </div>
            </header>
            <main className="wrap">
                <div className="eyebrow">Gameweek 12 &nbsp; / &nbsp; Draft</div>
                <h1>Squad builder</h1>
                <p className="lede">Pick up to three players with a £20.0m budget.</p>
                <div className="columns">
                    <section
                        aria-label="Player catalogue"
                        className={'card catalogue' + (fixtureVariant === 2 ? ' fixed' : '')}
                    >
                        <div className="section-heading">
                            <h2>Players</h2>
                            <span>{filtered.length} listed</span>
                        </div>
                        <div className="filters">
                            <label>
                                Search
                                <input
                                    type="search"
                                    placeholder="Player name"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </label>
                            <label>
                                Team
                                <select value={team} onChange={(e) => setTeam(e.target.value)}>
                                    <option value="">All teams</option>
                                    <option>City</option>
                                    <option>Rovers</option>
                                </select>
                            </label>
                            <label>
                                Position
                                <select value={position} onChange={(e) => setPosition(e.target.value)}>
                                    <option value="">All positions</option>
                                    <option>MID</option>
                                    <option>DEF</option>
                                    <option>FWD</option>
                                </select>
                            </label>
                        </div>
                        {status === 'loading' && (
                            <p className="notice" role="status">
                                Loading players…
                            </p>
                        )}
                        {status === 'error' && (
                            <div className="notice" role="alert">
                                Could not load players. <Button onClick={load}>Retry</Button>
                            </div>
                        )}
                        {status === 'ready' &&
                            (!filtered.length ? (
                                <p className="notice">No matching players</p>
                            ) : (
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Player</th>
                                            <th>Pts</th>
                                            <th>Price</th>
                                            <th>Pick</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filtered.map((player) => (
                                            <tr key={player.id}>
                                                <td>
                                                    <div className="player">
                                                        <Kit team={player.team} />
                                                        <div>
                                                            <strong>{player.name}</strong>
                                                            <small>
                                                                {player.team} · {player.position}
                                                            </small>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>{player.points}</td>
                                                <td>{money(player.cost)}</td>
                                                <td>
                                                    <Button
                                                        variant="outlined"
                                                        size="small"
                                                        aria-label={
                                                            (chosen(player) ? 'Selected ' : 'Add ') + player.name
                                                        }
                                                        disabled={
                                                            chosen(player) ||
                                                            squad.length >= 3 ||
                                                            player.cost > available ||
                                                            (busy && fixtureVariant !== 6)
                                                        }
                                                        onClick={() => add(player)}
                                                    >
                                                        {chosen(player) ? 'Added' : '+ Add'}
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ))}
                    </section>
                    <section className="card squad" aria-label="My squad">
                        <div className="summary">
                            <div className="budget">Remaining budget</div>
                            <strong data-testid="budget">{money(available)}</strong>
                            <div className="meter">
                                <div style={{ width: Math.max(0, Math.min(100, available / 2)) + '%' }} />
                            </div>
                        </div>
                        <div className="section-heading">
                            <h2>My squad</h2>
                            <span>{squad.length} / 3</span>
                        </div>
                        <ol>
                            {squad.map((player, index) => (
                                <li key={index}>
                                    <div className="player">
                                        <Kit team={player.team} />
                                        <div>
                                            <strong>{player.name}</strong>
                                            <small>
                                                {money(player.cost)} · {player.position}
                                            </small>
                                        </div>
                                    </div>
                                    <div className="actions">
                                        <Button
                                            size="small"
                                            disabled={busy}
                                            aria-label={'Transfer ' + player.name}
                                            onClick={() => setOutgoing(player)}
                                        >
                                            Transfer
                                        </Button>
                                        <Button
                                            size="small"
                                            disabled={busy}
                                            aria-label={'Remove ' + player.name}
                                            onClick={() => remove(player)}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </li>
                            ))}
                            {Array.from({ length: 3 - squad.length }, (_, i) => (
                                <li key={'empty' + i} className="empty">
                                    <span>+</span> Open slot
                                </li>
                            ))}
                        </ol>
                        <div className="feedback" role="status">
                            {message || 'Select a player to get started'}
                        </div>
                    </section>
                </div>
            </main>
            <Dialog
                open={!!outgoing}
                aria-labelledby="transfer-title"
                fullWidth
                maxWidth="xs"
                onClose={(_, reason) => {
                    if (reason !== 'escapeKeyDown' || fixtureVariant !== 3) cancel()
                }}
            >
                <DialogTitle id="transfer-title">Transfer {outgoing?.name}</DialogTitle>
                <DialogContent>
                    <label>
                        Replacement
                        <select
                            value={incoming?.id ?? ''}
                            onChange={(e) => setIncoming(players.find((p) => p.id === Number(e.target.value)))}
                        >
                            <option value="">Choose a player</option>
                            {players
                                .filter((p) => !chosen(p))
                                .map((p) => (
                                    <option
                                        key={p.id}
                                        value={p.id}
                                        disabled={p.cost > available + (outgoing?.cost ?? 0)}
                                    >
                                        {p.name} · {money(p.cost)}
                                    </option>
                                ))}
                        </select>
                    </label>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 3 }}>
                    <Button onClick={cancel}>Cancel</Button>
                    <Button variant="contained" disabled={!incoming} onClick={transfer}>
                        Confirm transfer
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    )
}

createRoot(document.getElementById('root')!).render(
    <ThemeProvider theme={theme}>
        <CssBaseline />
        <App />
    </ThemeProvider>,
)

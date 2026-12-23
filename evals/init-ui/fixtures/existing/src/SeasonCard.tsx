interface SeasonCardProps {
    season: string
}

export const SeasonCard = ({ season }: SeasonCardProps) => (
    <article className="card">
        <h2>Season</h2>
        <p>{season}</p>
    </article>
)

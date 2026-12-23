const minute = 60_000
export const cachePolicies = {
    volatile: { staleTime: 15_000, gcTime: 5 * minute },
    standard: { staleTime: 2 * minute, gcTime: 10 * minute },
    reference: { staleTime: 60 * minute, gcTime: 120 * minute },
} as const

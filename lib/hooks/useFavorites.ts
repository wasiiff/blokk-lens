import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { addFavorite, fetchFavorites, removeFavorite } from "@/services/queries"
import type { MarketCoin } from "@/types/types"

type FavoriteCoin = Pick<MarketCoin, "id" | "name" | "symbol">

/** The signed-in user's favorite coin ids. `toggleFavorite` is undefined when signed out. */
export function useFavorites() {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const { data } = useQuery({ queryKey: ["favorites"], queryFn: fetchFavorites, enabled: !!session })
  const favoriteIds = new Set(session ? data?.map((coin) => coin.id) : [])

  const { mutate, isError } = useMutation({
    mutationFn: async (coin: FavoriteCoin) => {
      const remove = favoriteIds.has(coin.id)
      await (remove ? removeFavorite(coin.id) : addFavorite(coin.id))
      return remove
    },
    onSuccess: (removed, coin) => {
      queryClient.setQueryData<MarketCoin[]>(["favorites"], (list = []) =>
        removed ? list.filter(({ id }) => id !== coin.id) : [...list, coin as MarketCoin]
      )
      queryClient.invalidateQueries({ queryKey: ["favorites"] })
    },
  })

  return { favoriteIds, toggleFavorite: session ? mutate : undefined, toggleFailed: isError }
}

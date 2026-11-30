import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ShoppingBag, Coins, Check, Package } from "lucide-react";

const CATEGORIES = [
  { value: "vestuario", label: "Vestuário", icon: "👕" },
  { value: "pet", label: "Pets", icon: "🤖" },
  { value: "fundo", label: "Fundos", icon: "🖼️" },
];

const SAMPLE_SHOP_ITEMS = [
  {
    id: "sample-vestuario-1",
    name: "Camiseta Espacial",
    category: "vestuario",
    layer: "body",
    price: 30,
    image_url: "/shop/camiseta-espacial.svg",
    is_active: true,
  },
  {
    id: "sample-vestuario-2",
    name: "Tênis Neon",
    category: "vestuario",
    layer: "feet",
    price: 45,
    image_url: "/shop/tenis-neon.svg",
    is_active: true,
  },
  {
    id: "sample-pet-1",
    name: "Companion Robô",
    category: "pet",
    layer: "pet",
    price: 55,
    image_url: "/shop/companion-robo.svg",
    is_active: true,
  },
  {
    id: "sample-pet-2",
    name: "Bichinho de Luz",
    category: "pet",
    layer: "pet",
    price: 20,
    image_url: "/shop/bichinho-luz.svg",
    is_active: true,
  },
  {
    id: "sample-fundo-1",
    name: "Fundo Galáxia",
    category: "fundo",
    layer: "background",
    price: 40,
    image_url: "/shop/fundo-galaxia.svg",
    is_active: true,
  },
  {
    id: "sample-fundo-2",
    name: "Fundo Praia",
    category: "fundo",
    layer: "background",
    price: 25,
    image_url: "/shop/fundo-praia.svg",
    is_active: true,
  },
];

const AvatarShop = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeCategory, setActiveCategory] = useState("vestuario");

  const { data: profile } = useQuery({
  queryKey: ["profile-avatar", user?.id],
  queryFn: async () => {
    const { data } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("user_id", user!.id)
      .single();
    return data;
  },
  enabled: !!user,
});

  // User coin balance
  const { data: profileQuizState } = useQuery({
    queryKey: ["profile-quiz-coins", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("quiz_coins")
        .eq("user_id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const coins = profileQuizState?.quiz_coins ?? 100;

  // Shop items
  const { data: shopItems = [] } = useQuery({
    queryKey: ["shop-items"],
    queryFn: async () => {
      const { data } = await supabase.from("shop_items").select("*").eq("is_active", true).order("price");
      return data || [];
    },
  });

  // User owned items
  const { data: ownedItems = [] } = useQuery({
    queryKey: ["user-items", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_items")
        .select("*, shop_items(*)")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  // Calculate spent points
  const availableCoins = coins;

  const ownedItemIds = useMemo(() => new Set(ownedItems.map((ui: any) => ui.item_id)), [ownedItems]);

  // Purchase
  const purchaseMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const item = shopItems.find((shopItem: any) => shopItem.id === itemId);
      if (!item) throw new Error("Item não encontrado");

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ quiz_coins: coins - item.price })
        .eq("user_id", user!.id);
      if (profileError) throw profileError;

      const { error: insertError } = await supabase.from("user_items").insert({ user_id: user!.id, item_id: itemId });
      if (insertError) {
        await supabase
          .from("profiles")
          .update({ quiz_coins: coins })
          .eq("user_id", user!.id);
        throw insertError;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["user-items"] });
      qc.invalidateQueries({ queryKey: ["profile-quiz-coins", user?.id] });
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
      toast({ title: "Item comprado! 🎉" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  // Equip/unequip
  const equipMutation = useMutation({
    mutationFn: async ({ userItemId, equip }: { userItemId: string; equip: boolean }) => {
      const { error } = await supabase.from("user_items").update({ is_equipped: equip }).eq("id", userItemId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["user-items"] });
    },
  });

  const itemsToShow = shopItems.length > 0 ? shopItems : SAMPLE_SHOP_ITEMS;
  const isExampleMode = shopItems.length === 0;
  const filteredItems = itemsToShow.filter((i: any) => i.category === activeCategory);
  const equippedItems = ownedItems.filter((ui: any) => ui.is_equipped);
  const bodyItem = equippedItems.find((ui: any) => ui.shop_items?.layer === "body");
  const feetItem = equippedItems.find((ui: any) => ui.shop_items?.layer === "feet");
  const petItem = equippedItems.find((ui: any) => ui.shop_items?.layer === "pet");
  const backgroundItem = equippedItems.find((ui: any) => ui.shop_items?.layer === "background");

  return (
    <div className="space-y-6">
      {/* Avatar preview */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-foreground">Seu avatar com os itens equipados</h4>
          <span className="text-xs text-muted-foreground">Atualizado automaticamente</span>
        </div>
        <div className="relative mx-auto aspect-square max-w-[260px] overflow-hidden rounded-3xl border border-border bg-gradient-to-b from-[#F6FBFF] via-[#EAF4FF] to-[#DCEBFF] shadow-[0_10px_24px_rgba(21,55,114,0.10)]">
          {backgroundItem?.shop_items?.image_url && (
            <img src={backgroundItem.shop_items.image_url} alt={backgroundItem.shop_items.name} className="absolute inset-0 h-full w-full object-cover opacity-70" />
          )}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.55),transparent_55%)]" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white/40 to-transparent" />
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Avatar do usuário" className="absolute left-1/2 top-1/2 h-[58%] w-[58%] -translate-x-1/2 -translate-y-1/2 object-contain" />
          ) : (
            <div className="absolute left-1/2 top-1/2 flex h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-[#9DB4D9] bg-white/75 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C6F95] shadow-sm">
              Avatar
            </div>
          )}
          {bodyItem?.shop_items?.image_url && (
            <img src={bodyItem.shop_items.image_url} alt={bodyItem.shop_items.name} className="absolute left-1/2 top-[56%] h-[52%] w-[52%] -translate-x-1/2 -translate-y-1/2 object-contain" />
          )}
          {feetItem?.shop_items?.image_url && (
            <img src={feetItem.shop_items.image_url} alt={feetItem.shop_items.name} className="absolute left-1/2 top-[77%] h-[26%] w-[26%] -translate-x-1/2 -translate-y-1/2 object-contain" />
          )}
          {petItem?.shop_items?.image_url && (
            <img src={petItem.shop_items.image_url} alt={petItem.shop_items.name} className="absolute right-4 bottom-4 h-24 w-24 object-contain" />
          )}
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-display font-bold text-foreground">Lojinha</h3>
        </div>
        <div className="flex items-center gap-2 bg-yellow-500/10 text-yellow-600 px-3 py-2 rounded-full">
          <Coins className="w-4 h-4" />
          <span className="font-display font-semibold tabular-nums">{availableCoins}</span>
        </div>
      </div>
      {isExampleMode && (
        <div className="rounded-2xl border border-border bg-muted px-4 py-3 text-sm text-foreground">
          Itens de exemplo exibidos porque a lojinha ainda não tem produtos cadastrados.
        </div>
      )}

      {/* Category tabs */}
      <div className="flex gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            onClick={() => setActiveCategory(cat.value)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeCategory === cat.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{cat.icon}</span>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Items grid */}
      {filteredItems.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum item disponível nesta categoria ainda.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredItems.map((item: any) => {
            const owned = ownedItemIds.has(item.id);
            const canAfford = availableCoins >= item.price && !isExampleMode;
            const userItem = ownedItems.find((ui: any) => ui.item_id === item.id);
            const isEquipped = userItem?.is_equipped;

            return (
              <div
                key={item.id}
                className={`bg-card border rounded-xl overflow-hidden transition-all ${
                  isEquipped ? "border-primary ring-2 ring-primary/20" : "border-border"
                }`}
              >
                {/* Image */}
                <div className="aspect-square bg-muted/50 flex items-center justify-center p-2">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} className="w-full h-full object-contain" />
                  ) : (
                    <Package className="w-10 h-10 text-muted-foreground/40" />
                  )}
                </div>

                {/* Info */}
                <div className="p-3 space-y-2">
                  <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                  <div className="flex items-center gap-2 bg-yellow-500/10 text-yellow-600 px-3 py-2 rounded-full"> {/* Muda a cor do fundo e do texto do container de moedas */}
                    <Coins className="w-4 h-4" /> {/* Muda a cor do ícone de moedas */}
                    <span className="font-display font-semibold tabular-nums">{coins}</span>
                  </div>

                  {owned ? (
                    <button
                      onClick={() => equipMutation.mutate({ userItemId: userItem.id, equip: !isEquipped })}
                      disabled={equipMutation.isPending}
                      className={`w-full py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isEquipped
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      {isEquipped ? (
                        <span className="flex items-center justify-center gap-1"><Check className="w-3 h-3" /> Equipado</span>
                      ) : "Equipar"}
                    </button>
                  ) : (
                    <button
                      onClick={() => purchaseMutation.mutate(item.id)}
                      disabled={!canAfford || purchaseMutation.isPending}
                      className="w-full py-1.5 rounded-lg bg-secondary text-secondary-foreground text-xs font-medium hover:bg-secondary/80 transition-colors disabled:opacity-50"
                    >
                      {isExampleMode ? "Item de exemplo" : canAfford ? "Comprar" : "Sem moedas"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Equipped items preview */}
      {ownedItems.filter((ui: any) => ui.is_equipped).length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h4 className="text-sm font-semibold text-foreground">Itens Equipados</h4>
          <div className="flex flex-wrap gap-2">
            {ownedItems
              .filter((ui: any) => ui.is_equipped)
              .map((ui: any) => (
                <div key={ui.id} className="flex items-center gap-2 bg-primary/10 px-3 py-1.5 rounded-full">
                  {ui.shop_items?.image_url && (
                    <img src={ui.shop_items.image_url} alt={ui.shop_items.name} className="w-5 h-5 rounded object-contain" />
                  )}
                  <span className="text-xs font-medium text-primary">{ui.shop_items?.name}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AvatarShop;

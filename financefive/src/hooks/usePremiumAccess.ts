import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getSubscriptionAccessInfo } from "@/lib/subscriptionStatus";

export const usePremiumAccess = () => {
  const { user } = useAuth();

  const { data: subscription, isLoading } = useQuery({
    queryKey: ["user-premium-access", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("trial_ends_at, status, current_period_end")
        .eq("user_id", user!.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { hasAccess, trialEndsAt } = getSubscriptionAccessInfo(subscription);

  return {
    isPremium: hasAccess,
    trialEndsAt,
    isLoading,
  };
};
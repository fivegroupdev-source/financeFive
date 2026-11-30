declare module "https://esm.sh/@supabase/supabase-js@2" {
  export function createClient(...args: any[]): any;
}

declare module "https://esm.sh/@supabase/supabase-js@2.49.4" {
  export function createClient(...args: any[]): any;
}

declare module "https://esm.sh/stripe@14.25.0?target=deno" {
  const Stripe: any;
  export default Stripe;
}

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Promise<Response> | Response): void;
};

import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { loadStripe, PaymentRequest } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  PaymentRequestButtonElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft, Lock, CreditCard, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { SiApplepay, SiGooglepay } from "react-icons/si";

import type { Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | null = null;

const getStripePromise = (): Promise<Stripe | null> => {
  if (!stripePromise) {
    stripePromise = fetch("/api/stripe/publishable-key")
      .then((res) => res.json())
      .then((data) => {
        if (data.publishableKey) {
          return loadStripe(data.publishableKey);
        }
        return null;
      })
      .catch(() => null);
  }
  return stripePromise;
};

const PACKAGE_INFO = {
  standard: {
    name: "Standard Digital",
    price: "$20",
    description: "Digital vertical montage compilation",
  },
  pro: {
    name: "Pro Edit",
    price: "$35",
    description: "Captions, music & transitions",
  },
  video_card: {
    name: "Video Card",
    price: "$100",
    description: "Premium linen card with 1080p screen",
  },
};

function CheckoutForm({
  clientSecret,
  projectId,
  packageTier,
  recipientName,
  amount,
  onSuccess,
}: {
  clientSecret: string;
  projectId: string;
  packageTier: string;
  recipientName: string;
  amount: number;
  onSuccess: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentRequest, setPaymentRequest] = useState<PaymentRequest | null>(null);
  const [canMakePayment, setCanMakePayment] = useState(false);
  const { toast } = useToast();

  const packageInfo = PACKAGE_INFO[packageTier as keyof typeof PACKAGE_INFO];

  useEffect(() => {
    if (!stripe || !amount) return;

    const pr = stripe.paymentRequest({
      country: "US",
      currency: "usd",
      total: {
        label: packageInfo?.name || "Video Gift Package",
        amount: amount,
      },
      requestPayerName: true,
      requestPayerEmail: true,
    });

    pr.canMakePayment().then((result) => {
      if (result) {
        setPaymentRequest(pr);
        setCanMakePayment(true);
      }
    });

    pr.on("paymentmethod", async (e) => {
      const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        { payment_method: e.paymentMethod.id },
        { handleActions: false }
      );

      if (confirmError) {
        e.complete("fail");
        setErrorMessage(confirmError.message || "Payment failed");
      } else if (paymentIntent) {
        e.complete("success");
        if (paymentIntent.status === "requires_action") {
          const { error } = await stripe.confirmCardPayment(clientSecret);
          if (error) {
            setErrorMessage(error.message || "Payment failed");
          } else {
            toast({
              title: "Payment successful!",
              description: "Your order has been confirmed.",
            });
            onSuccess();
          }
        } else {
          toast({
            title: "Payment successful!",
            description: "Your order has been confirmed.",
          });
          onSuccess();
        }
      }
    });
  }, [stripe, amount, clientSecret, packageInfo?.name, toast, onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/checkout/success?project_id=${projectId}`,
      },
      redirect: "if_required",
    });

    if (error) {
      setErrorMessage(error.message || "Payment failed");
      setIsProcessing(false);
    } else if (paymentIntent && paymentIntent.status === "succeeded") {
      toast({
        title: "Payment successful!",
        description: "Your order has been confirmed.",
      });
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-[#F7F3ED] dark:bg-[#1a1a1a] rounded-lg p-4 mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">Package</span>
          <span className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]">
            {packageInfo?.name}
          </span>
        </div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">For</span>
          <span className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]">
            {recipientName}
          </span>
        </div>
        <div className="flex justify-between items-center pt-2 border-t border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
          <span className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">Total</span>
          <span className="text-xl font-bold text-[#C9A36A]">
            {packageInfo?.price}
          </span>
        </div>
      </div>

      {canMakePayment && paymentRequest && (
        <div className="mb-6">
          <PaymentRequestButtonElement
            options={{
              paymentRequest,
              style: {
                paymentRequestButton: {
                  type: "default",
                  theme: "dark",
                  height: "48px",
                },
              },
            }}
          />
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-[#0B0B0B]/10 dark:bg-[#F7F3ED]/10" />
            <span className="text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">
              or pay with card
            </span>
            <div className="flex-1 h-px bg-[#0B0B0B]/10 dark:bg-[#F7F3ED]/10" />
          </div>
        </div>
      )}

      {!canMakePayment && (
        <div className="flex items-center gap-2 text-sm text-[#0B0B0B]/60 dark:text-[#F7F3ED]/60 mb-4">
          <SiApplepay className="w-8 h-5" />
          <SiGooglepay className="w-8 h-5" />
          <CreditCard className="w-5 h-5" />
          <span>Pay with card, Apple Pay, or Google Pay</span>
        </div>
      )}

      <PaymentElement
        options={{
          layout: "tabs",
        }}
      />

      {errorMessage && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm">
          {errorMessage}
        </div>
      )}

      <Button
        type="submit"
        disabled={!stripe || isProcessing}
        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white py-6 text-lg"
        data-testid="button-pay"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Lock className="w-5 h-5 mr-2" />
            Pay {packageInfo?.price}
          </>
        )}
      </Button>

      <p className="text-center text-sm text-[#0B0B0B]/50 dark:text-[#F7F3ED]/50">
        Your payment is secured with 256-bit SSL encryption
      </p>
    </form>
  );
}

function SuccessView({ projectId, packageTier }: { projectId: string; packageTier: string }) {
  const [, setLocation] = useLocation();

  useEffect(() => {
    // Redirect to upsell page for standard and pro tiers
    // Video card is the highest tier - no upsell available
    const timer = setTimeout(() => {
      if (packageTier === "video_card") {
        setLocation(`/checkout/success?project_id=${projectId}`);
      } else {
        setLocation(`/checkout/upsell/${projectId}`);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [projectId, packageTier, setLocation]);

  return (
    <div className="text-center py-12">
      <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="w-10 h-10 text-green-600" />
      </div>
      <h2 className="text-2xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-2">
        Payment Successful!
      </h2>
      <p className="text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 mb-6">
        One moment please...
      </p>
      <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#C9A36A]" />
    </div>
  );
}

export default function EmbeddedCheckout() {
  const params = useParams<{ projectId: string; packageTier: string }>();
  const [, setLocation] = useLocation();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeInstance, setStripeInstance] = useState<Awaited<ReturnType<typeof loadStripe>> | null>(null);
  const [stripeError, setStripeError] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<{
    amount: number;
    productName: string;
    recipientName: string;
  } | null>(null);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    getStripePromise()
      .then((stripe) => {
        if (stripe) {
          setStripeInstance(stripe);
        } else {
          setStripeError(true);
        }
      })
      .catch((error) => {
        console.error("Failed to initialize Stripe:", error);
        setStripeError(true);
      });
  }, []);

  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ["/api/checkout/project", params.projectId],
    queryFn: async () => {
      const res = await fetch(`/api/checkout/project/${params.projectId}`);
      if (!res.ok) throw new Error("Failed to load project");
      return res.json();
    },
    enabled: !!params.projectId,
  });

  const createPaymentIntent = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/checkout/create-payment-intent", {
        projectId: params.projectId,
        packageTier: params.packageTier,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setClientSecret(data.clientSecret);
      setPaymentDetails({
        amount: data.amount,
        productName: data.productName,
        recipientName: data.recipientName,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to initialize checkout",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (params.projectId && params.packageTier && !clientSecret) {
      createPaymentIntent.mutate();
    }
  }, [params.projectId, params.packageTier]);

  if (projectLoading || createPaymentIntent.isPending || (!stripeInstance && !stripeError)) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (stripeError) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white dark:bg-[#1a1a1a] border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
          <CardContent className="pt-6 text-center">
            <p className="text-red-600 dark:text-red-400 mb-4">
              Unable to load payment system. Please refresh the page and try again.
            </p>
            <Button
              onClick={() => window.location.reload()}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90"
            >
              Refresh Page
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (paymentComplete) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white dark:bg-[#1a1a1a] border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
          <CardContent className="pt-6">
            <SuccessView projectId={params.projectId!} packageTier={params.packageTier!} />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] py-8 px-4">
      <div className="max-w-md mx-auto">
        <button
          onClick={() => setLocation(`/project/${params.projectId}`)}
          className="flex items-center gap-2 text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70 hover:text-[#C9A36A] mb-6 transition-colors"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to project
        </button>

        <Card className="bg-white dark:bg-[#1a1a1a] border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
          <CardHeader className="text-center border-b border-[#0B0B0B]/10 dark:border-[#F7F3ED]/10">
            <div className="w-12 h-12 bg-[#C9A36A]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6 text-[#C9A36A]" />
            </div>
            <CardTitle className="text-xl text-[#0B0B0B] dark:text-[#F7F3ED]">
              Secure Checkout
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {clientSecret && paymentDetails && stripeInstance ? (
              <Elements
                stripe={stripeInstance}
                options={{
                  clientSecret,
                  appearance: {
                    theme: "stripe",
                    variables: {
                      colorPrimary: "#C9A36A",
                      colorBackground: "#ffffff",
                      colorText: "#0B0B0B",
                      fontFamily: "system-ui, sans-serif",
                      borderRadius: "8px",
                    },
                  },
                }}
              >
                <CheckoutForm
                  clientSecret={clientSecret}
                  projectId={params.projectId!}
                  packageTier={params.packageTier!}
                  recipientName={paymentDetails.recipientName}
                  amount={paymentDetails.amount}
                  onSuccess={() => setPaymentComplete(true)}
                />
              </Elements>
            ) : (
              <div className="text-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A] mx-auto" />
                <p className="mt-4 text-[#0B0B0B]/70 dark:text-[#F7F3ED]/70">
                  Preparing checkout...
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[#0B0B0B]/40 dark:text-[#F7F3ED]/40 mt-6">
          Powered by Stripe. By completing this purchase you agree to our terms.
        </p>
      </div>
    </div>
  );
}

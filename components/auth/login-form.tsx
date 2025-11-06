'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Eye, EyeOff, Smartphone } from 'lucide-react';
import { signIn, sendOTP, verifyOTP, signInWithOTP } from '@/lib/auth-client';
import { toast } from 'sonner';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const otpSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

type LoginFormData = z.infer<typeof loginSchema>;
type OTPFormData = z.infer<typeof otpSchema>;

interface LoginFormProps {
  onSuccess?: () => void;
  redirectTo?: string;
}

export function LoginForm({ onSuccess, redirectTo }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [needOTP, setNeedOTP] = useState(false);
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const router = useRouter();

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const otpForm = useForm<OTPFormData>({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      otp: '',
    },
  });

  const onLoginSubmit = async (data: LoginFormData) => {
    try {
      setIsLoading(true);
      setEmail(data.email);

      const result = await signIn.email({
        email: data.email,
        password: data.password,
        callbackURL: redirectTo || '/dashboard',
      });

      if (result.error) {
        // If login requires OTP, initiate OTP flow
        if (result.error.message?.includes('OTP')) {
          setNeedOTP(true);
          toast.info('OTP verification required');
          return;
        }
        toast.error(result.error.message || 'Login failed');
        return;
      }

      // Check if user has phone number for OTP
      if (result.data?.user && !result.data.user.phone) {
        toast.warning('No phone number associated with account. Please contact HR.');
        return;
      }

      // Login successful
      toast.success('Login successful');
      onSuccess?.();
      router.push(redirectTo || '/dashboard');
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const onSendOTP = async () => {
    if (!email) return;

    try {
      setIsLoading(true);
      const result = await sendOTP(email);

      if (result.success) {
        setOtpSent(true);
        toast.success('OTP sent to your phone');
      } else {
        toast.error('Failed to send OTP');
      }
    } catch (error) {
      console.error('Send OTP error:', error);
      toast.error('Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const onVerifyOTP = async (data: OTPFormData) => {
    try {
      setIsLoading(true);

      // Verify OTP first
      const verifyResult = await verifyOTP(email, data.otp);

      if (!verifyResult.success) {
        toast.error('Invalid OTP');
        return;
      }

      // If OTP is verified, proceed with login
      const loginData = loginForm.getValues();
      const result = await signInWithOTP(loginData.email, loginData.password, data.otp);

      if (result.error) {
        toast.error(result.error.message || 'Login failed');
        return;
      }

      toast.success('Login successful');
      onSuccess?.();
      router.push(redirectTo || '/dashboard');
    } catch (error) {
      console.error('Verify OTP error:', error);
      toast.error('Failed to verify OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const onResendOTP = async () => {
    try {
      setIsLoading(true);
      const result = await sendOTP(email);

      if (result.success) {
        toast.success('OTP resent to your phone');
      } else {
        toast.error('Failed to resend OTP');
      }
    } catch (error) {
      console.error('Resend OTP error:', error);
      toast.error('Failed to resend OTP');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold text-center">Login</CardTitle>
        <CardDescription className="text-center">
          Enter your credentials to access the HRIS system
        </CardDescription>
      </CardHeader>

      <CardContent>
        {needOTP ? (
          <div className="space-y-4">
            <Alert>
              <Smartphone className="h-4 w-4" />
              <AlertDescription>
                An OTP has been sent to your registered phone number. Please enter it below.
              </AlertDescription>
            </Alert>

            <form onSubmit={otpForm.handleSubmit(onVerifyOTP)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="otp">One-Time Password</Label>
                <Input
                  id="otp"
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  maxLength={6}
                  {...otpForm.register('otp')}
                  className="text-center text-lg tracking-widest"
                />
                {otpForm.formState.errors.otp && (
                  <p className="text-sm text-red-500">{otpForm.formState.errors.otp.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Verify OTP
              </Button>

              {otpSent && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={onResendOTP}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    'Resend OTP'
                  )}
                </Button>
              )}
            </form>
          </div>
        ) : (
          <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                {...loginForm.register('email')}
                disabled={isLoading}
              />
              {loginForm.formState.errors.email && (
                <p className="text-sm text-red-500">{loginForm.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  {...loginForm.register('password')}
                  disabled={isLoading}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              {loginForm.formState.errors.password && (
                <p className="text-sm text-red-500">{loginForm.formState.errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign In
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="flex flex-col space-y-2">
        <div className="text-sm text-center space-x-2">
          <span className="text-muted-foreground">Forgot your password?</span>
          <Button variant="link" className="p-0 h-auto font-normal" asChild>
            <a href="/forgot-password">Reset it here</a>
          </Button>
        </div>

        {needOTP && (
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => setNeedOTP(false)}
            disabled={isLoading}
          >
            Back to Login
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
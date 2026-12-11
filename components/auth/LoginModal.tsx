'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, AlertCircle } from '@/components/ui/platform-icons';
import toast from 'react-hot-toast';
import { authApi, type ApiError } from '@/lib/api';
import { useAppDispatch } from '@/lib/hooks';
import { useRouter } from 'next/navigation';
import { setCredentials } from '@/lib/features/auth/authSlice';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/password-input';
import { Button } from '@/components/ui/Button';

const loginSchema = z.object({
  email: z.email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

const isApiError = (error: unknown): error is ApiError => {
  if (!error || typeof error !== 'object' || !('message' in error)) {
    return false;
  }

  return typeof (error as { message?: unknown }).message === 'string';
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) {
    return error.message;
  }

  if (isApiError(error)) {
    return error.message;
  }

  return fallback;
};

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSignup: () => void;
  onSwitchToForgotPassword: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onSwitchToSignup,
  onSwitchToForgotPassword,
}) => {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [rateLimitInfo, setRateLimitInfo] = useState<{
    blocked: boolean;
    retryAfter?: number;
  }>({ blocked: false });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      const response = await authApi.login(data);

      dispatch(
        setCredentials({
          user: response?.data.user,
          accessToken: response?.data.accessToken,
          refreshToken: response?.data.refreshToken,
          sessionId: response?.data.sessionId,
        })
      );

      toast.success('Welcome back! 🎉');
      onClose();
      reset();

      if (response?.data?.user?.role?.toUpperCase() === 'VENDOR') {
        router.push('/vendor/dashboard');
      }
    } catch (error: unknown) {
      if (isApiError(error) && error.statusCode === 429) {
        const retryAfter = error.retryAfter || 900;

        setRateLimitInfo({
          blocked: true,
          retryAfter,
        });
        toast.error(error.message);

        setTimeout(
          () => {
            setRateLimitInfo({ blocked: false });
          },
          retryAfter * 1000
        );
      } else {
        toast.error(getErrorMessage(error, 'Invalid email or password'));
      }
    }
  };

  const handleSwitchToSignup = () => {
    reset();
    onSwitchToSignup();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Welcome back"
      description="Sign in to your account"
      size="md"
      footer={
        <p className="text-center text-xs sm:text-sm text-gray-600">
          Don&apos;t have an account?{' '}
          <button
            onClick={handleSwitchToSignup}
            className="font-semibold text-purple-600 hover:text-purple-700 transition-colors"
          >
            Sign up
          </button>
        </p>
      }
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-2.5 sm:space-y-3.5 md:space-y-4"
      >
        {/* Rate Limit Warning */}
        {rateLimitInfo.blocked && (
          <div className="flex gap-2 p-2.5 sm:p-3 bg-red-50 border border-red-200 rounded-lg sm:rounded-xl">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-red-800">
                Too many login attempts
              </p>
              <p className="text-xs text-red-600 mt-0.5 sm:mt-1">
                Please wait {Math.ceil((rateLimitInfo.retryAfter || 900) / 60)}{' '}
                minutes before trying again
              </p>
            </div>
          </div>
        )}

        {/* Email Input */}
        <Input
          {...register('email')}
          type="email"
          label="Email address"
          placeholder="you@example.com"
          icon={Mail}
          error={errors.email?.message}
          disabled={isSubmitting || rateLimitInfo.blocked}
          autoComplete="email"
        />

        {/* Password Input */}
        <PasswordInput
            {...register('password')}
            label="Password"
            placeholder="Enter your password"
            icon={Lock}
            error={errors.password?.message}
            disabled={isSubmitting || rateLimitInfo.blocked}
            autoComplete="current-password"
          />

        {/* Forgot Password */}
        <div className="flex justify-end -mt-1">
          <button
            type="button"
            onClick={onSwitchToForgotPassword}
            className="text-xs sm:text-sm font-medium text-purple-600 hover:text-purple-700 transition-colors"
          >
            Forgot password?
          </button>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          disabled={rateLimitInfo.blocked}
        >
          Sign in
        </Button>
      </form>
    </Modal>
  );
};

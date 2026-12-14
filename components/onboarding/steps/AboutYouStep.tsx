"use client";

import { useEffect, useRef, useState } from "react";
import { saveOnboardingFirstName } from "@/components/onboarding/onboardingStorage";
import WelcomeHeroImage from "@/components/onboarding/WelcomeHeroImage";
import FieldError from "@/components/ui/FieldError";
import { getFieldErrorId } from "@/components/ui/FormField";
import { StepHeader } from "@/components/steps";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import { useStepAnswer, useStepGate } from "@/lib/funnel/useStepAnswer";
import {
  fetchEnvironment,
  formatCityLabel,
  searchCities,
  type CityResult,
  type EnvironmentData,
} from "@/lib/funnel/geo";

/**
 * Step 1 — contact fields (name, phone, email) plus age, gender, and city.
 * City uses the Open-Meteo search + environment API.
 */

const inputClassName =
  "w-full rounded-2xl border border-brand-border-light/70 bg-white px-4 py-3.5 text-sm text-brand-ink shadow-sm outline-none transition-colors placeholder:text-brand-gray/45 focus:border-brand-primary sm:py-4 sm:text-[15px]";

const inputErrorClassName = "border-brand-error focus:border-brand-error";

const labelClassName = "mb-2 block text-sm text-brand-ink sm:text-[0.9375rem]";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_MIN_DIGITS = 10;
const PHONE_MAX_DIGITS = 15;

type GenderOption = "female" | "male" | "prefer-not-to-say";
type StepField = "firstName" | "phone" | "email" | "age" | "gender" | "city";

const genderOptions: { value: GenderOption; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

function digitCount(value: string) {
  return value.replace(/\D/g, "").length;
}

function getInputClassName(hasError: boolean) {
  return `${inputClassName}${hasError ? ` ${inputErrorClassName}` : ""}`;
}

function GenderOption({
  label,
  value,
  selected,
  onSelect,
}: {
  label: string;
  value: GenderOption;
  selected: boolean;
  onSelect: (value: GenderOption) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`flex items-center gap-2.5 rounded-full px-3 py-1.5 transition-colors ${
        selected ? "bg-brand-light text-white" : "text-brand-gray/70"
      }`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
          selected
            ? "border-white bg-white"
            : "border-brand-border-light bg-white"
        }`}
      >
        {selected ? (
          <span className="h-2 w-2 rounded-full bg-brand-light" />
        ) : null}
      </span>
      <span className="text-sm sm:text-[15px]">{label}</span>
    </button>
  );
}

function PollutionIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="h-7 w-7 text-brand-light sm:h-8 sm:w-8"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M4 20H20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6 20V12H10V20" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 20V8H16V20" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M18 20V14H20V20" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function UvIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-7 w-7 text-brand-light sm:h-8 sm:w-8" fill="none">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M12 2V4M12 20V22M2 12H4M20 12H22M4.9 4.9L6.3 6.3M17.7 17.7L19.1 19.1M19.1 4.9L17.7 6.3M6.3 17.7L4.9 19.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HumidityIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-7 w-7 text-brand-light sm:h-8 sm:w-8" fill="none">
      <path
        d="M12 3C12 3 5 10.5 5 15a7 7 0 1014 0c0-4.5-7-12-7-12z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function EnvironmentStat({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <span className="flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9">
        {children}
      </span>
      <span className="mt-2 text-[11px] capitalize text-brand-gray sm:text-xs">
        {label}
      </span>
      <span className="mt-0.5 text-sm font-semibold text-brand-ink sm:text-[0.9375rem]">
        {value}
      </span>
    </div>
  );
}

function getFieldErrors({
  firstName,
  phone,
  email,
  age,
  gender,
  location,
}: {
  firstName: string;
  phone: string;
  email: string;
  age: string;
  gender: GenderOption | null;
  location: string;
}) {
  const errors: Partial<Record<StepField, string>> = {};

  if (!firstName.trim()) {
    errors.firstName = "Name is required.";
  }

  const digits = digitCount(phone);
  if (!phone.trim()) {
    errors.phone = "Phone number is required.";
  } else if (digits < PHONE_MIN_DIGITS || digits > PHONE_MAX_DIGITS) {
    errors.phone = "Please enter a valid phone number.";
  }

  const trimmedEmail = email.trim();
  if (!trimmedEmail) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = "Email is not valid.";
  }

  if (!age.trim()) {
    errors.age = "Age is required.";
  } else {
    const parsed = Number(age);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 120) {
      errors.age = "Please enter a valid age.";
    }
  }

  if (gender === null) {
    errors.gender = "Gender is required.";
  }

  if (!location.trim()) {
    errors.city = "City is required.";
  }

  return errors;
}

export default function AboutYouStep() {
  const [firstName, setFirstName] = useStepAnswer<string>(
    "onboarding.firstName",
    "",
  );
  const [phone, setPhone] = useStepAnswer<string>("onboarding.phone", "");
  const [email, setEmail] = useStepAnswer<string>("onboarding.email", "");
  const [age, setAge] = useStepAnswer<string>("onboarding.age", "");
  const [gender, setGender] = useStepAnswer<GenderOption | null>(
    "onboarding.gender",
    null,
  );
  const [location, setLocation] = useStepAnswer<string>("booking.location", "");
  const [lat, setLat] = useStepAnswer<number | null>("booking.locationLat", null);
  const [lon, setLon] = useStepAnswer<number | null>("booking.locationLon", null);

  const setAnswer = useFunnelStore((state) => state.setAnswer);
  const setContact = useFunnelStore((state) => state.setContact);
  const validationAttempted = useFunnelStore(
    (state) => state.stepValidationAttempted,
  );
  const [touched, setTouched] = useState<Partial<Record<StepField, boolean>>>(
    {},
  );

  const [query, setQuery] = useState(location);
  const [results, setResults] = useState<CityResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [env, setEnv] = useState<EnvironmentData | null>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const selectedLabelRef = useRef(location);

  const fieldErrors = getFieldErrors({
    firstName,
    phone,
    email,
    age,
    gender,
    location,
  });
  useStepGate(Object.keys(fieldErrors).length === 0);

  const markTouched = (field: StepField) => {
    setTouched((current) =>
      current[field] ? current : { ...current, [field]: true },
    );
  };

  const shouldShowError = (field: StepField) =>
    Boolean(fieldErrors[field] && (validationAttempted || touched[field]));

  const firstNameError = shouldShowError("firstName")
    ? fieldErrors.firstName
    : undefined;
  const phoneError = shouldShowError("phone") ? fieldErrors.phone : undefined;
  const emailError = shouldShowError("email") ? fieldErrors.email : undefined;
  const ageError = shouldShowError("age") ? fieldErrors.age : undefined;
  const genderError = shouldShowError("gender")
    ? fieldErrors.gender
    : undefined;
  const cityError = shouldShowError("city") ? fieldErrors.city : undefined;

  useEffect(() => {
    if (query === selectedLabelRef.current || query.trim().length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const cities = await searchCities(query, controller.signal);
        setResults(cities);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    if (lat === null || lon === null) return;
    const controller = new AbortController();
    let active = true;

    void (async () => {
      setEnvLoading(true);
      try {
        const data = await fetchEnvironment(lat, lon, controller.signal);
        if (active) setEnv(data);
      } catch {
        if (active) setEnv(null);
      } finally {
        if (active) setEnvLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [lat, lon]);

  const handleSelect = (city: CityResult) => {
    const label = formatCityLabel(city);
    selectedLabelRef.current = label;
    setLocation(label);
    setAnswer("onboarding.city", city.name);
    setQuery(label);
    setLat(city.latitude);
    setLon(city.longitude);
    setResults([]);
    markTouched("city");
  };

  const handleCityChange = (value: string) => {
    setQuery(value);
    if (value !== selectedLabelRef.current) {
      selectedLabelRef.current = "";
      setLocation("");
      setAnswer("onboarding.city", null);
      setLat(null);
      setLon(null);
    }
  };

  const showStats = location.trim().length > 0;

  return (
    <div>
      <WelcomeHeroImage />

      <StepHeader
        className="mt-6 text-center sm:mt-7"
        title="Welcome"
        titleClassName="font-serif text-[1.75rem] leading-none text-brand-primary sm:text-[2rem]"
        subtitle="Tell us a few basics, then we'll ask about your skin."
        subtitleClassName="mx-auto mt-3 max-w-[20rem] text-sm font-normal leading-relaxed text-brand-ink sm:mt-3.5 sm:max-w-none sm:text-[0.9375rem]"
      />

      <div className="mt-6 space-y-4 sm:mt-7 sm:space-y-5">
        <div>
          <label htmlFor="contact-first-name" className={labelClassName}>
            Name
          </label>
          <input
            id="contact-first-name"
            type="text"
            name="firstName"
            autoComplete="given-name"
            placeholder="Your name"
            value={firstName}
            aria-invalid={firstNameError ? true : undefined}
            aria-describedby={
              firstNameError ? getFieldErrorId("contact-first-name") : undefined
            }
            onChange={(event) => {
              const value = event.target.value;
              setFirstName(value);
              setContact({ fullName: value });
              saveOnboardingFirstName(value);
            }}
            onBlur={() => markTouched("firstName")}
            className={getInputClassName(Boolean(firstNameError))}
          />
          <FieldError
            id={getFieldErrorId("contact-first-name")}
            message={firstNameError}
          />
        </div>

        <div>
          <label htmlFor="contact-phone" className={labelClassName}>
            Phone number
          </label>
          <input
            id="contact-phone"
            type="tel"
            inputMode="numeric"
            name="phone"
            autoComplete="tel"
            placeholder="+92 300 0000000"
            value={phone}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={
              phoneError ? getFieldErrorId("contact-phone") : undefined
            }
            onChange={(event) => {
              const value = event.target.value;
              setPhone(value);
              setContact({ phone: value });
            }}
            onBlur={() => markTouched("phone")}
            className={getInputClassName(Boolean(phoneError))}
          />
          <FieldError id={getFieldErrorId("contact-phone")} message={phoneError} />
          <p className="mt-2 text-xs leading-relaxed text-brand-gray sm:text-[0.8125rem]">
            This is how we send your assessment and confirm your payment.{" "}
            <span className="italic">
              We never share your number, and we will not add you to any
              marketing list.
            </span>
          </p>
        </div>

        <div>
          <label htmlFor="contact-email" className={labelClassName}>
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={
              emailError ? getFieldErrorId("contact-email") : undefined
            }
            onChange={(event) => {
              const value = event.target.value;
              setEmail(value);
              setContact({ email: value });
            }}
            onBlur={() => markTouched("email")}
            className={getInputClassName(Boolean(emailError))}
          />
          <FieldError id={getFieldErrorId("contact-email")} message={emailError} />
        </div>

        <div>
          <label htmlFor="age" className={labelClassName}>
            Age
          </label>
          <input
            id="age"
            type="number"
            name="age"
            placeholder="Enter age"
            min={1}
            max={120}
            inputMode="numeric"
            required
            aria-invalid={ageError ? true : undefined}
            aria-describedby={ageError ? getFieldErrorId("age") : undefined}
            value={age}
            onChange={(event) => setAge(event.target.value)}
            onBlur={() => markTouched("age")}
            className={getInputClassName(Boolean(ageError))}
          />
          <FieldError id={getFieldErrorId("age")} message={ageError} />
        </div>

        <div>
          <p className={labelClassName} id="gender-label">
            Gender
          </p>
          <div
            role="group"
            aria-labelledby="gender-label"
            aria-invalid={genderError ? true : undefined}
            aria-describedby={
              genderError ? getFieldErrorId("gender") : undefined
            }
            className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:gap-x-6"
          >
            {genderOptions.map((option) => (
              <GenderOption
                key={option.value}
                label={option.label}
                value={option.value}
                selected={gender === option.value}
                onSelect={(value) => {
                  setGender(value);
                  markTouched("gender");
                }}
              />
            ))}
          </div>
          <FieldError id={getFieldErrorId("gender")} message={genderError} />
        </div>

        <div>
          <div
            className={`relative ${
              results.length > 0 || searching ? "z-50 mb-48 sm:mb-52" : ""
            }`}
          >
            <label htmlFor="city" className={labelClassName}>
              City
            </label>
            <input
              id="city"
              name="city"
              type="text"
              autoComplete="off"
              placeholder="Search your city..."
              required
              aria-invalid={cityError ? true : undefined}
              aria-describedby={cityError ? getFieldErrorId("city") : undefined}
              value={query}
              onChange={(event) => handleCityChange(event.target.value)}
              onBlur={() => markTouched("city")}
              className={getInputClassName(Boolean(cityError))}
            />

            {(results.length > 0 || searching) && (
              <ul className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-60 w-full overflow-auto rounded-2xl border border-brand-border-light/70 bg-white py-1 shadow-lg">
                {searching && results.length === 0 ? (
                  <li className="px-4 py-2.5 text-sm text-brand-gray">Searching...</li>
                ) : (
                  results.map((city) => (
                    <li key={city.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(city)}
                        className="flex w-full flex-col items-start px-4 py-2.5 text-left transition-colors hover:bg-brand-purple-soft/40"
                      >
                        <span className="text-sm text-brand-ink sm:text-[0.9375rem]">
                          {city.name}
                        </span>
                        <span className="text-xs text-brand-gray">
                          {[city.admin1, city.country].filter(Boolean).join(", ")}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
          <FieldError id={getFieldErrorId("city")} message={cityError} />

          {showStats ? (
            <div className="mt-5 flex items-start justify-between gap-3 rounded-2xl border border-brand-border-light/50 bg-white px-4 py-4 shadow-sm sm:mt-6 sm:gap-4 sm:px-5 sm:py-5">
              <EnvironmentStat
                label="UV index"
                value={
                  envLoading
                    ? "..."
                    : env?.uvIndex != null
                      ? String(Math.round(env.uvIndex))
                      : "—"
                }
              >
                <UvIcon />
              </EnvironmentStat>
              <EnvironmentStat
                label="Humidity"
                value={
                  envLoading
                    ? "..."
                    : env?.humidity != null
                      ? `${Math.round(env.humidity)}%`
                      : "—"
                }
              >
                <HumidityIcon />
              </EnvironmentStat>
              <EnvironmentStat
                label="Pollution (AQI)"
                value={
                  envLoading
                    ? "..."
                    : env?.aqi != null
                      ? String(Math.round(env.aqi))
                      : "—"
                }
              >
                <PollutionIcon />
              </EnvironmentStat>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

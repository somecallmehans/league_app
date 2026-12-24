import { useMemo, useEffect, useState } from "react";
import { toast } from "react-toastify";

import { useNavigate } from "react-router-dom";
import {
  useForm,
  FormProvider,
  useFormContext,
  useWatch,
  Controller,
} from "react-hook-form";

import {
  useGetAchievementTypesQuery,
  usePostDecklistMutation,
} from "../../api/apiSlice";
import {
  useGoBack,
  useDecklistCart,
  useCommanderColors,
  useCommanderOptions,
} from "../../hooks";
import {
  TextInput,
  Selector,
  CheckBoxInput,
} from "../../components/FormInputs";
import CalloutCard from "../../components/CalloutCard";
import { textValidate } from "../../components/Modals/SignInModal";
import StandardButton from "../../components/Button";
import { deriveAchievementKey } from "../leagueSession/AchievementCart";
import { normalizeDecklistAchievements } from "../leagueSession/ScorecardPage";

import ColorGrid from "../../components/ColorGrid";
import { SimpleSelect } from "../crud/CrudComponents";

export const pointLookup: Record<number, number> = {
  5: 0,
  4: 1,
  3: 2,
  2: 3,
  1: 4,
  0: 5,
};

const AchievementCart = ({
  colorLength = -1,
}: {
  colorLength: number | undefined;
}) => {
  const { control, setValue, getValues } = useFormContext();
  const { achievements, lookup } = useDecklistCart();
  const { data: achievementTypes } = useGetAchievementTypesQuery();
  const [typeFilter, setTypeFilter] = useState<{
    label: string;
    value: number;
  } | null>(null);

  const visibleAchievements = useMemo(() => {
    if (!typeFilter?.value) return achievements ?? [];
    return (achievements ?? []).filter(
      (achievement) => achievement.type_id === typeFilter.value,
    );
  }, [achievements, typeFilter]);

  const cart = useWatch({ control, name: "achievements" }) ?? [];
  const basePoints = !cart.some((car: any) => car.id === 2)
    ? (pointLookup[colorLength] ?? 0)
    : 0;

  const sum = useMemo(() => {
    const cartPoints =
      cart?.reduce((acc: number, curr: any) => {
        const pts =
          curr.achievement_id != null
            ? (lookup?.[curr.achievement_id] ?? 0)
            : (lookup?.[curr.id] ?? 0);
        return acc + pts;
      }, 0) ?? 0;

    return basePoints + cartPoints;
  }, [cart, lookup, basePoints]);

  return (
    <div className="flex flex-col">
      <h2 className="text-lg font-semibold text-zinc-700">
        Deckbuilding Achievements{" "}
        <span className={`text-bold ${sum > 0 ? "text-green-600" : ""}`}>
          {sum}
        </span>{" "}
        Points
      </h2>
      <div className="border-t mb-2" />
      <div className="flex flex-col justify-between mb-2">
        <div className="text-xs text-blue-700 bg-blue-50 border-l-4 border-blue-200 px-3 py-1.5 rounded mb-2">
          The below is a search bar. Type in to search for achievements. Select
          an achievement to add it to your decklist.
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mt-2">
          <SimpleSelect
            placeholder="Type"
            options={(achievementTypes ?? []).map((type) => ({
              label: type.name,
              value: type.id,
            }))}
            value={typeFilter}
            isMulti={false}
            isClearable
            onChange={(obj: { label: string; value: number } | null) =>
              setTypeFilter(obj || null)
            }
            classes="sm:w-1/3"
          />
          <Selector
            name="picker"
            options={visibleAchievements}
            control={control}
            placeholder="Search for an achievement"
            getOptionLabel={(option) => option.name}
            getOptionValue={(option) => deriveAchievementKey(option)}
            containerClasses="grow"
            isClearable
            onChange={(selected) => {
              if (!selected) {
                setValue("picker", null, {
                  shouldDirty: true,
                  shouldValidate: false,
                });
                return;
              }

              const curr = getValues("achievements") ?? [];

              setValue(
                "achievements",
                [
                  ...curr,
                  { ...(selected as any), tempId: crypto.randomUUID() },
                ],
                { shouldDirty: true, shouldValidate: false },
              );

              setValue("picker", null, {
                shouldDirty: true,
                shouldValidate: false,
              });
            }}
          />
        </div>
      </div>
      <div className="h-80 overflow-y-auto  bg-zinc-100 p-4 rounded-lg border drop-shadow-md flex flex-col gap-2">
        {cart.map(
          (
            c: {
              tempId?: string;
              name: string | undefined;
              id?: number;
              achievement_id?: number;
              scalable_term_id?: number;
            },
            idx: number,
          ) => (
            <div
              className="flex justify-between bg-white rounded-lg p-2 shadow-md  items-center"
              key={deriveAchievementKey(c, idx)}
            >
              <div className="text-sm">{c.name}</div>
              <span aria-hidden className="flex-1 h-4  mx-1" />
              <i
                className="fa fa-trash text-zinc-500 hover:text-red-500"
                onClick={() => {
                  setValue(
                    "achievements",
                    cart.filter((x: any) => x.tempId !== c.tempId),
                  );
                }}
              />
            </div>
          ),
        )}
      </div>
      {sum > 0 ? (
        <p className="text-xs italic text-blue-600 mt-1">
          Note: the point total above is only representative of deck building +
          color achievements, and not points potentially earned during a match.
        </p>
      ) : (
        <div className="my-4" />
      )}
    </div>
  );
};

export type DecklistFormValues = {
  name: string;
  url: string;
  commander: { id: number; name: string; color_id: number } | null;
  partner: { id: number; name: string; color_id: number } | null;
  companion: { id: number; name: string; color_id: number } | null;
  achievements: Array<
    | { id: number; name: string; tempId?: string }
    | {
        achievement_id: number;
        scalable_term_id: number;
        name: string;
        tempId?: string;
      }
  >;
  give_credit: boolean;

  code?: string;
};

type DecklistFormMode = "create" | "edit";

interface DecklistFormProps {
  initialValues?: DecklistFormValues;
  mode: DecklistFormMode;
  onSubmit: (values: any) => Promise<void> | void;
  onDelete?: (values: any) => Promise<void> | void;
  wrapperClasses?: string;
}

export function DecklistForm({
  mode,
  initialValues,
  onSubmit,
  onDelete,
  wrapperClasses = "px-4 py-8 md:p-8 h-auto mb-4",
}: DecklistFormProps) {
  const { commanderOptions, partnerOptions, companionOptions } =
    useCommanderOptions();

  const methods = useForm({
    defaultValues: initialValues ?? {
      name: "",
      url: "",
      commander: null,
      partner: null,
      companion: null,
      achievements: [],
      give_credit: false,
      ...(mode === "create" ? { code: "" } : {}),
    },
  });
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    getValues,
    reset,
  } = methods;
  const Back = useGoBack("/");

  const selectedCommander = useWatch({ control, name: "commander" });
  const selectedPartner = useWatch({ control, name: "partner" });

  const { colorLength, colorName } = useCommanderColors(
    selectedCommander?.color_id,
    selectedPartner?.color_id,
  );

  useEffect(() => {
    if (mode === "edit" && initialValues) {
      reset(initialValues, { keepDirty: false });
    }
  }, [mode, initialValues, reset]);

  const showCode = mode === "create";

  return (
    <div className={`${wrapperClasses}`}>
      <Back />
      <div className="my-2 grid gap-3 md:grid-cols-2">
        <CalloutCard
          tag="Important"
          title="Before you submit"
          tagClassName="bg-emerald-600"
          items={[
            "Add at least one achievement that your deck qualifies for before submitting.",
            showCode ? (
              <>
                Enter your verification code. Get it by typing{" "}
                <span className="font-semibold">/mycode</span> in league
                Discord.
              </>
            ) : (
              "No verification code is needed when editing an existing decklist."
            ),
            <span className="font-bold text-rose-700">
              Submitting a decklist is optional and <u>not required</u> to
              participate in Commander League.
            </span>,
          ]}
        />

        <CalloutCard
          tag="Info"
          title="How to submit"
          tagClassName="bg-violet-600"
          items={[
            "Enter a deck name, paste the decklist URL, and select your commander(s).",
            <>
              Choose any{" "}
              <span className="font-medium">deckbuilding achievements</span>{" "}
              your deck earns. Color identity achievements are added
              automatically.
            </>,
            "Choose whether your name appears on the decklist page as creator credit.",
          ]}
        />
      </div>
      <div className="mx-auto w-full">
        <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2 h-full">
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-zinc-700">
                    General Info
                  </h2>
                  <ColorGrid
                    colors={colorName}
                    submitted
                    show
                    noHover
                    isSmall
                  />
                </div>
                <div className="border-t mb-2" />
                <div className="text-sm mt-1">Name your decklist</div>
                <TextInput
                  name="name"
                  defaultValue=""
                  placeholder="Deck Name"
                  control={control}
                  type="text"
                  classes="text-sm w-full border rounded-lg p-2 mb-2"
                  errors={errors}
                  rules={{ required: "Required" }}
                />
                <div className="text-sm mt-1">
                  Share the Moxfield or Archidekt URL for your decklist
                </div>
                <TextInput
                  name="url"
                  defaultValue=""
                  placeholder="URL"
                  control={control}
                  type="text"
                  classes="text-sm w-full border rounded-lg p-2 mb-2"
                  errors={errors}
                  rules={{ required: "Required" }}
                />
                <div className="text-sm mt-1">
                  Select your decklist's commander
                </div>
                <Selector
                  name="commander"
                  placeholder="Commander"
                  control={control}
                  options={commanderOptions}
                  isClearable
                  filterOption={(option, input) => {
                    if (input.length > 1) {
                      return option.label
                        .toLowerCase()
                        .includes(input.toLowerCase());
                    }
                    return option.value === "-1";
                  }}
                  getOptionLabel={(option) => option.name}
                  getOptionValue={(option) => String(option.id)}
                  classes="mb-2"
                />
                <div className="text-sm mt-1">
                  (Optional) Select your decklist's partner/background
                </div>
                <Selector
                  name="partner"
                  placeholder="Partner"
                  control={control}
                  options={partnerOptions}
                  isClearable
                  filterOption={(option, input) => {
                    if (input.length > 1) {
                      return option.label
                        .toLowerCase()
                        .includes(input.toLowerCase());
                    }
                    return option.value === "-1";
                  }}
                  getOptionLabel={(option) => option.name}
                  getOptionValue={(option) => String(option.id)}
                  classes="mb-2"
                  disabled={!selectedCommander}
                />
                <div className="text-sm mt-1">
                  (Optional) Select your decklist's companion
                </div>
                <Selector
                  name="companion"
                  placeholder="Companion"
                  control={control}
                  options={companionOptions}
                  isClearable
                  getOptionLabel={(option) => option.name}
                  getOptionValue={(option) => String(option.id)}
                  classes="mb-2"
                  disabled={!selectedCommander}
                  onChange={(selected) => {
                    const cart = getValues("achievements") ?? [];
                    if (!selected) {
                      setValue("companion", null, {
                        shouldDirty: true,
                        shouldValidate: false,
                      });
                      setValue(
                        "achievements",
                        cart.filter(
                          (item) => !("id" in item && item.id === 28),
                        ),
                      );
                      return;
                    }
                    // TODO Fix this hack that no one
                    // will care about but me lmao
                    if (cart.some((item) => "id" in item && item.id === 28)) {
                      return;
                    }
                    setValue("achievements", [
                      ...cart,
                      {
                        id: 28,
                        name: 'Win with a deck that includes one of Ikoria\'s "Companions" as a companion',
                        tempId: crypto.randomUUID(),
                      },
                    ]);
                  }}
                />
              </div>
              <AchievementCart colorLength={colorLength} />
            </div>
            <div className="mt-4 backdrop-blur border-t py-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-end md:gap-4">
              <Controller
                name="give_credit"
                control={control}
                defaultValue={false}
                render={({ field }) => (
                  <CheckBoxInput
                    {...field}
                    checked={field.value}
                    label="Do you want named credit for this deck?"
                    classes="flex items-start md:items-center w-full md:w-auto"
                  />
                )}
              />
              {showCode ? (
                <TextInput
                  name="code"
                  defaultValue=""
                  placeholder="User code"
                  control={control}
                  type="text"
                  containerClasses="w-full md:w-48"
                  classes="text-sm w-full border rounded-lg p-2"
                  rules={{
                    validate: (value) =>
                      textValidate(value as string | undefined),
                  }}
                />
              ) : null}
              <StandardButton
                title="Submit"
                type="submit"
                disabled={isSubmitting}
              />
              {!showCode ? (
                <StandardButton
                  title="Delete"
                  type="button"
                  action={onDelete}
                  className="bg-red-500 text-white data-[hover]:bg-red-600"
                />
              ) : null}
            </div>
            {showCode && errors && errors?.code && (
              <div className="text-sm text-red-500 flex justify-end">
                {errors?.code?.message?.toString()}
              </div>
            )}
          </form>
        </FormProvider>
      </div>
    </div>
  );
}

export default function DecklistFormWrapper() {
  const [postDecklist] = usePostDecklistMutation();
  const navigate = useNavigate();
  const handleFormSubmit = async (data: any) => {
    const { picker, achievements, ...clean } = data;

    if (achievements.length === 0) {
      toast.error("Must add at least 1 achievement to submit a decklist.");
      return;
    }

    const payload = {
      ...clean,
      code: (clean["code"] ?? "").toUpperCase(),
      commander: clean.commander?.id,
      partner: clean.partner?.id,
      companion: clean.companion?.id,
      achievements: normalizeDecklistAchievements(achievements) ?? [],
    };

    try {
      await postDecklist(payload).unwrap();
      navigate(-1);
    } catch (error) {
      console.error("Failed to submit decklist.", error);
    }
  };
  return <DecklistForm mode="create" onSubmit={handleFormSubmit} />;
}

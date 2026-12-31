import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { api, downloadBlob, formatINR } from "../../services/api";
import { CustomSelect } from "../../components/CustomSelect";
import { CustomDatePicker } from "../../components/CustomDatePicker";
import type {
  CompanySetting,
  ConsistencyWarning,
  Customer,
  Destination,
  Employee,
  Hotel,
  Itinerary,
  ItineraryDay,
  ItineraryPlace,
  PublicItinerarySnapshot,
  TemplateItem,
  TouristPlace,
  Vehicle,
} from "../../types";
import { CustomerItineraryView } from "../public_site/CustomerItineraryView";

const STEPS = [
  "Customer",
  "Trip Details",
  "Transport",
  "Day-wise Plan",
  "Tariff & Pricing",
  "Package Info",
  "Terms & Cancellation",
  "Preview & Publish",
];

const emptyItinerary = (company?: CompanySetting | null): Itinerary => {
  const defaultBank =
    company?.bank_accounts?.find((b) => b.is_default) || company?.bank_accounts?.[0] || {};
  const terms: any[] = [];
  const defaultNotes = company?.default_important_notes?.length
    ? company.default_important_notes
    : [
        "Under unavoidable circumstances itineraries may be changed or reversed, however, all inclusions in the itinerary will remain the same.",
        "Tour manager will meet as per the above-designated points. Kindly reconfirm the details with our travel advisor 1 week prior to departure.",
        "Normal Check in (02:00 pm) & Check out (12:00 pm).",
        "If the total count varies, there will be changes in the total value Accordingly.",
      ];
  defaultNotes.forEach((c, i) =>
    terms.push({ category: "NOTE", title: "", content: c, days_prior: "", charge_percentage: "", sort_order: i })
  );
  const defaultPaymentTerms = company?.default_payment_terms?.length
    ? company.default_payment_terms
    : [
        "The guest will have to make the 50% payment for confirming the services.",
        "The guest will have to make the full payment before tour departure.",
        "Any Hike in visa fee/VFS fees or increases in government tax are not under the company's control. Therefore, any such additional charges shall be paid by the guest.",
      ];
  defaultPaymentTerms.forEach((c, i) =>
    terms.push({ category: "PAYMENT_TERM", title: "", content: c, days_prior: "", charge_percentage: "", sort_order: i })
  );
  const defaultCancelNotes = company?.default_cancellation_notes?.length
    ? company.default_cancellation_notes
    : [
        "If the guest decides to cancel the tour for any reason whatsoever then she/he shall give a written application to the company within a specified time limit along with the original receipt issued by the Company. Such cancellation will attract the cancellation charges stated hereunder.",
        "Cancellation charges will be calculated on Gross Tour cost and the cancellation charges shall depend on the date of departure & the date of cancellation.",
      ];
  defaultCancelNotes.forEach((c, i) =>
    terms.push({ category: "CANCELLATION_NOTE", title: "", content: c, days_prior: "", charge_percentage: "", sort_order: i })
  );
  const defaultSlabs = company?.default_cancellation_rules?.length
    ? company.default_cancellation_rules
    : [
        { days_prior: "10 Days Before", charge_percentage: "25%" },
        { days_prior: "5 Days Before", charge_percentage: "50%" },
        { days_prior: "2 Days Before", charge_percentage: "75%" },
        { days_prior: "24 hrs. / No Show", charge_percentage: "100%" },
      ];
  defaultSlabs.forEach((r, i) =>
    terms.push({
      category: "CANCELLATION_RULE",
      title: "",
      content: `${r.days_prior}: ${r.charge_percentage}`,
      days_prior: r.days_prior,
      charge_percentage: r.charge_percentage,
      sort_order: i,
    })
  );

  return {
    title: "",
    short_description: "",
    customer: "",
    followup_employee: null,
    template: null,
    starting_location: "",
    destination: null,
    destination_name: "",
    start_date: null,
    end_date: null,
    number_of_days: 3,
    number_of_nights: 2,
    adults: 2,
    children: 0,
    infants: 0,
    travel_type: "Family Tour",
    special_requirements: "",
    welcome_message:
      "We are pleased to welcome you as a valuable customer of Neo Aspire Journeys. We hope your tour with us will be a memorable one.",
    status: "DRAFT",
    show_bank_details: true,
    selected_bank_account: defaultBank as any,
    payment_methods_text: company?.default_payment_methods || "",
    closing_note: "*** Expecting your esteemed presence with us ***\nTHANK YOU",
    consistency_confirmed: false,
    days: [
      {
        day_number: 1,
        date: null,
        title: "Arrival & Sightseeing",
        starting_location: "",
        pickup_details: "",
        transfer_details: "",
        activities_summary: "",
        breakfast_details: "",
        lunch_details: "",
        dinner_details: "",
        hotel_checkin: "Check in hotel",
        hotel_checkout: "",
        night_stay: "",
        notes: "",
        places: [],
      },
    ],
    hotels: [],
    vehicles: [],
    cost: {
      pricing_mode: "GROUP",
      passengers_summary: "2 Adults",
      accommodation_label: "2 Sharing Basis",
      transportation_label: "",
      food_label: "Breakfast only",
      additional_activities_label: "Nil",
      accommodation_cost: 0,
      transportation_cost: 0,
      food_cost: 0,
      package_cost: 0,
      additional_activities_cost: 0,
      gst_percentage: 5,
      gst_amount: 0,
      other_charges: 0,
      discount: 0,
      final_total: 0,
      per_person_cost: 0,
      manual_override: false,
      override_reason: "",
      currency: "INR",
    },
    inclusions: (company?.default_inclusions || []).map((text, sort_order) => ({ text, sort_order })),
    exclusions: (company?.default_exclusions || []).map((text, sort_order) => ({ text, sort_order })),
    terms,
  };
};

export const ItineraryBuilderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canOverridePrice = user?.can_override_price || false;

  const [step, setStep] = useState(0);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [customServiceInput, setCustomServiceInput] = useState("");
  const [complimentDropdownOpen, setComplimentDropdownOpen] = useState(false);
  const [customComplimentInput, setCustomComplimentInput] = useState("");
  const [destSearch, setDestSearch] = useState("");
  const DEFAULT_CHIPS = [
    { label: "+ Departure from", text: "> Departure from Coimbatore — Begin your exciting journey!" },
    { label: "+ Arrival at", text: "> Arrival at Destination — Warm welcome!" },
    { label: "+ Night Stay", text: "> Dinner & Night Stay at Hotel — Relax and recharge for tomorrow's adventure." },
    { label: "+ Breakfast", text: "> Breakfast — Start your day with a fresh and delicious morning meal." },
    { label: "+ Lunch", text: "> Lunch — Enjoy a refreshing midday meal before continuing the tour." },
    { label: "+ Dinner", text: "> Dinner — Relish a delightful evening meal to wrap up the day." },
    { label: "+ Campfire", text: "> Campfire — Enjoy a warm evening campfire with music & fun." },
    { label: "+ Jeep Safari", text: "> Jeep Safari — Thrilling off-road sightseeing adventure." },
    { label: "+ DJ Music", text: "> DJ Music — Fun-filled evening DJ & dance session." },
    { label: "+ Boating", text: "> Boating — Scenic backwater / lake boating experience." },
    { label: "+ Refreshment", text: "> Refreshment — Quick tea, coffee & snacks break." },
    { label: "+ Check in", text: "> Check in Hotel — Smooth check-in and fresh-up." },
    { label: "+ Check out", text: "> Check out Hotel — Pack up and get ready for the next leg." },
    { label: "+ Transfer to", text: "> Transfer to " },
    { label: "+ Departure to", text: "> Departure to Coimbatore — Return journey with sweet memories!" },
    { label: "+ Full Day Train Travel", text: "> Full Day Train Travel — Scenic daylong train journey." },
  ];
  const [scheduleChips, setScheduleChips] = useState<{ label: string; text: string }[]>(() => {
    try {
      const saved = localStorage.getItem("neo_custom_schedule_chips");
      return saved ? JSON.parse(saved) : DEFAULT_CHIPS;
    } catch {
      return DEFAULT_CHIPS;
    }
  });
  const [showChipModal, setShowChipModal] = useState(false);
  const [editingChipIdx, setEditingChipIdx] = useState<number | null>(null);
  const [chipLabel, setChipLabel] = useState("");
  const [chipText, setChipText] = useState("");
  const [showPlaceModal, setShowPlaceModal] = useState(false);
  const [nextCodeNum, setNextCodeNum] = useState<number>(1);
  useEffect(() => {
    if (!id) {
      const now = new Date();
      const prefix = `NAJ${String(now.getMonth() + 1).padStart(2, "0")}${now.getFullYear()}_`;
      api.get("/itineraries/", { params: { search: prefix, page_size: 100 } }).then((res) => {
        const list = res.data?.results || res.data || [];
        let maxSeq = 0;
        for (const item of list) {
          const code = String(item.itinerary_code || "");
          if (code.startsWith(prefix)) {
            const n = parseInt(code.split("_").pop() || "0", 10);
            if (!isNaN(n)) maxSeq = Math.max(maxSeq, n);
          }
        }
        setNextCodeNum(maxSeq + 1);
      }).catch(() => {});
    }
  }, [id]);
  const [newPlaceDestId, setNewPlaceDestId] = useState<number | "">("");
  const [newPlaceName, setNewPlaceName] = useState("");
  const [savingPlace, setSavingPlace] = useState(false);
  const cursorPosRef = React.useRef<Record<number, { start: number; end: number }>>({});
  const dayUndoStackRef = React.useRef<Record<number, string[]>>({});
  const pushDayUndo = (dIdx: number, prevText: string) => {
    const stack = dayUndoStackRef.current[dIdx] || [];
    if (stack[stack.length - 1] !== prevText) {
      dayUndoStackRef.current[dIdx] = [...stack.slice(-29), prevText];
    }
  };
  const showTimingMode = false;
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>({ 0: true });
  const [sbOpen, setSbOpen] = useState<{ dayIdx: number; mode: 1 | 2 | 3 } | null>(null);
  const [sbPickup, setSbPickup] = useState("Airport");
  const [sbVehicle, setSbVehicle] = useState("");
  const [sbHotel, setSbHotel] = useState("");
  const [sbDrop, setSbDrop] = useState("Return to hotel for overnight stay");
  const [sbLeisure, setSbLeisure] = useState("Evening free for leisure and relaxation at the hotel");
  const [sbFormat, setSbFormat] = useState<"paragraph" | "keypoints">("paragraph");
  const [sbPlaces, setSbPlaces] = useState<string[]>([]);
  const [locSectionOpen, setLocSectionOpen] = useState<Record<number, boolean>>({ 0: true });
  const [dayLocs, setDayLocs] = useState<Record<number, string[]>>({});
  const [dayPlanFormat, setDayPlanFormat] = useState<Record<number, "keypoints" | "paragraph">>({});
  const [hotelSectionOpen, setHotelSectionOpen] = useState<Record<number, boolean>>({});
  const [dayHotelMeta, setDayHotelMeta] = useState<Record<number, { hotelId: number | null; hotelName: string; season: "season" | "off_season"; category: string; mealPlan: string; nights: number; rate: number; sharings: { basis: string; rooms: number; rate?: number }[] }>>({});
  const [transportSectionOpen, setTransportSectionOpen] = useState<Record<number, boolean>>({});
  const [dayTransportMeta, setDayTransportMeta] = useState<Record<number, { mode?: "Road Vehicle" | "Train" | "Flight"; vehicleId: number | null; vehicleName: string; dayCost: number; note: string; boarding?: string; destination?: string; depTime?: string; arrTime?: string; baggageNote?: string; legs?: { direction: string; route: string }[] }>>({});
  const [actSectionOpen, setActSectionOpen] = useState<Record<number, boolean>>({});
  const [dayActivities, setDayActivities] = useState<Record<number, { name: string; adultPrice: number; childPrice: number }[]>>({});
  const [selectedAutoVehicleId, setSelectedAutoVehicleId] = useState("");
  const [hotelStarFilter, setHotelStarFilter] = useState("");
  const [hotelSeasonMode, setHotelSeasonMode] = useState<"season" | "off_season">("season");
  const markupPct = "0";
  const [profitAmt, setProfitAmt] = useState<string>("0");
  const [perPersonInput, setPerPersonInput] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState("");
  const [error, setError] = useState("");

  const [company, setCompany] = useState<CompanySetting | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [touristPlaces, setTouristPlaces] = useState<TouristPlace[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [_templates, setTemplates] = useState<TemplateItem[]>([]);

  const [form, setForm] = useState<Itinerary>(() => emptyItinerary(null));

  useEffect(() => {
    if (!(form as any).primary_state && destinations.length > 0) {
      let match: any = null;
      if (form.destination) {
        match = destinations.find((d: any) => d.id === form.destination);
      }
      if (!match && form.destination_name) {
        const names = form.destination_name.split(/\s*[-–,]\s*/).map((s) => s.trim().toLowerCase()).filter(Boolean);
        match = destinations.find((d: any) => names.includes((d.name || "").trim().toLowerCase()))
          || destinations.find((d: any) => form.destination_name!.toLowerCase().includes((d.name || "").trim().toLowerCase()));
      }
      if (!match && form.title) {
        match = destinations.find((d: any) => form.title.toLowerCase().includes((d.name || "").trim().toLowerCase()));
      }
      if (match?.state) {
        setForm((prev) => ({ ...prev, primary_state: match.state } as any));
      }
    }
  }, [form.destination, form.destination_name, form.title, destinations]);

  useEffect(() => {
    if (!selectedAutoVehicleId && form.vehicles.length > 0 && vehicles.length > 0) {
      const fv: any = form.vehicles[0];
      const match: any = vehicles.find((v: any) => v.id === fv.vehicle || v.name === fv.vehicle_name);
      if (match) {
        setSelectedAutoVehicleId(String(match.id));
      }
    }
  }, [form.vehicles, vehicles]);

  useEffect(() => {
    if (!form.destination_name) return;
    const d = Math.max(1, Number(form.number_of_days || 1));
    const n = Math.max(0, Number(form.number_of_nights || 0));
    const durLabel = n === 0 ? "One-Day Tour" : `${d}D / ${n}N Tour`;
    const autoTitle = `${form.destination_name} ${durLabel}`;
    const autoDesc = `Unforgettable ${n === 0 ? "One-Day" : `${d}D/${n}N`} ${form.travel_type || "Tour"} to ${form.destination_name}`;
    setForm((prev) => {
      const nextTitle = !prev.title || prev.title.endsWith("Tour") ? autoTitle : prev.title;
      const nextDesc = !prev.short_description || prev.short_description.startsWith("Unforgettable ") ? autoDesc : prev.short_description;
      if (nextTitle === prev.title && nextDesc === prev.short_description) return prev;
      return { ...prev, title: nextTitle, short_description: nextDesc };
    });
  }, [form.destination_name, form.number_of_days, form.number_of_nights, form.travel_type]);

  useEffect(() => {
    const t = String(form.travel_type || "");
    const a = Number(form.adults || 0);
    const c = Number(form.children || 0);
    const inf = Number(form.infants || 0);
    const summary = (t.startsWith("School") || t.startsWith("College"))
      ? `${a} Students${c ? `, ${c} Teachers` : ""}`
      : t.startsWith("Corporate")
      ? `${a} Employees`
      : t === "Friends"
      ? `${a} Friends`
      : `${a} Adults${c ? `, ${c} Children` : ""}${inf ? `, ${inf} Infants` : ""}`;
    if (form.cost?.passengers_summary !== summary) {
      setForm((prev) => ({ ...prev, cost: { ...prev.cost, passengers_summary: summary } }));
    }
  }, [form.adults, form.children, form.infants, form.travel_type]);

  useEffect(() => {
    if (form.start_date && form.days.some((d) => !d.date)) {
      const baseDate = new Date(form.start_date);
      if (!isNaN(baseDate.getTime())) {
        setForm((prev) => ({
          ...prev,
          days: prev.days.map((d, idx) => {
            if (d.date) return d;
            const dt = new Date(baseDate);
            dt.setDate(dt.getDate() + idx);
            return { ...d, date: dt.toISOString().split("T")[0] };
          }),
        }));
      }
    }
  }, [form.start_date, form.days.length]);
  const [placeSearch, setPlaceSearch] = useState("");
  const [dragState, setDragState] = useState<{ dayIdx: number; placeIdx: number } | null>(null);
  const [customHotelDay, setCustomHotelDay] = useState<number | null>(null);
  const [customHotelForm, setCustomHotelForm] = useState({
    hotel_name: "",
    destination_name: "",
    room_category: "Deluxe",
    sharing_basis: "2 Sharing Basis",
    meal_plan: "Breakfast only",
    or_similar: false,
  });

  // Quick-create customer inline
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [quickCust, setQuickCust] = useState({ name: "", mobile: "", email: "", address: "" });

  // Preview & Publish state
  const [previewData, setPreviewData] = useState<PublicItinerarySnapshot | null>(null);
  const [warnings, setWarnings] = useState<ConsistencyWarning[]>([]);
  const [publishResult, setPublishResult] = useState<{ share_token: string; version: number } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [pdfPages, setPdfPages] = useState<"auto" | "1" | "2" | "3">("auto");
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewLoading, setPdfPreviewLoading] = useState(false);
  const [cartoonPos, _setCartoonPos] = useState<"bottom-center" | "bottom-left" | "bottom-right">("bottom-center");
  const [cartoonXY, setCartoonXY] = useState<{ x: number; y: number }>({ x: 35, y: 62 });
  const [showCoverPosModal, setShowCoverPosModal] = useState(false);
  const [draggingCartoon, setDraggingCartoon] = useState(false);

  const isInitialLoad = useRef(true);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      try {
        const [compRes, custRes, empRes, destRes, placeRes, hotelRes, vehRes, tplRes] = await Promise.all([
          api.get("/itineraries/company-settings/"),
          api.get("/customers/", { params: { page_size: 200 } }),
          api.get("/employees/", { params: { page_size: 200 } }),
          api.get("/master/destinations/", { params: { only_active: "true", page_size: 200 } }),
          api.get("/master/tourist-places/", { params: { only_active: "true", page_size: 500 } }),
          api.get("/master/hotels/", { params: { only_active: "true", page_size: 200 } }),
          api.get("/master/vehicles/", { params: { only_active: "true", page_size: 200 } }),
          api.get("/templates/", { params: { is_active: "true", page_size: 50 } }),
        ]);

        setCompany(compRes.data);
        setCustomers(custRes.data.results || custRes.data);
        setEmployees(empRes.data.results || empRes.data);
        setDestinations(destRes.data.results || destRes.data);
        setTouristPlaces(placeRes.data.results || placeRes.data);
        setHotels(hotelRes.data.results || hotelRes.data);
        setVehicles(vehRes.data.results || vehRes.data);
        setTemplates(tplRes.data.results || tplRes.data);

        if (id) {
          const itRes = await api.get(`/itineraries/${id}/`);
          const loadedTerms = itRes.data.terms || [];
          const defaults = emptyItinerary(compRes.data).terms;
          const mergedTerms = [...loadedTerms];
          (["NOTE", "PAYMENT_TERM", "CANCELLATION_NOTE", "CANCELLATION_RULE"] as const).forEach((cat) => {
            if (!loadedTerms.some((t: any) => t.category === cat)) {
              mergedTerms.push(...defaults.filter((d) => d.category === cat));
            }
          });
          setForm({ ...itRes.data, terms: mergedTerms });
          setWarnings(itRes.data.consistency_warnings || []);
        } else {
          setForm(emptyItinerary(compRes.data));
        }
      } finally {
        setLoading(false);
        setTimeout(() => {
          isInitialLoad.current = false;
        }, 400);
      }
    };
    loadAll();
  }, [id]);

  // Auto-calculate cost in UI
  const [transitLegsByDay, setTransitLegsByDay] = useState<
    Record<number, Array<{ date: string; description: string; vehicle_type: string; travel_mode: string }>>
  >({});

  const syncTransitLegsToDay = (
    dIdx: number,
    legs: Array<{ date: string; description: string; vehicle_type: string; travel_mode: string }>
  ) => {
    setTransitLegsByDay((prev) => ({ ...prev, [dIdx]: legs }));
    const formatted = legs
      .filter((l) => l.description.trim() || l.vehicle_type.trim())
      .map((l) => {
        const base = l.description.trim();
        const mode = l.travel_mode ? ` by ${l.travel_mode}` : "";
        const veh = l.vehicle_type.trim() ? ` (${l.vehicle_type.trim()})` : "";
        const dt = l.date ? ` [${l.date}]` : "";
        return `${base}${mode}${veh}${dt}`.trim();
      })
      .join("\n");
    updateDay(dIdx, { transfer_details: formatted });
  };

  const [discountMode, setDiscountMode] = useState(false);
  const [discountTiers, setDiscountTiers] = useState<Array<{
    package_cost: string;
    gst_percentage: string;
    other_charges: string;
    discount: string;
    final_total: string;
    manual_override: boolean;
  }>>([]);

  const createEmptyDiscountTier = () => ({
    package_cost: "0",
    gst_percentage: "5",
    other_charges: "0",
    discount: "0",
    final_total: "0",
    manual_override: false,
  });

  const calculatedTotals = useMemo(() => {
    const c = form.cost || ({} as any);
    const accom = Number(c.accommodation_cost || 0);
    const trans = Number(c.transportation_cost || 0);
    const food = Number(c.food_cost || 0);
    const pkg = Number(c.package_cost || 0);
    const act = Number(c.additional_activities_cost || 0);
    const other = Number(c.other_charges || 0);
    const disc = Number(c.discount || 0);
    const gstPct = Number(c.gst_percentage || 0);

    const subtotal = pkg > 0 ? pkg : accom + trans + food + act;
    const taxable = Math.max(0, subtotal + other - disc);
    const gstAmt = Math.round(taxable * (gstPct / 100));
    const finalTotal = c.manual_override && canOverridePrice ? Number(c.final_total || 0) : taxable + gstAmt;
    const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
    return {
      gst_amount: gstAmt,
      final_total: finalTotal,
      per_person_cost: Math.round(finalTotal / pax),
    };
  }, [form.cost, form.adults, form.children, canOverridePrice]);

  const calcTierTotals = (c: {
    package_cost: string;
    gst_percentage: string;
    other_charges: string;
    discount: string;
    final_total: string;
    manual_override: boolean;
  }) => {
    const pkg = Number(c.package_cost || 0);
    const other = Number(c.other_charges || 0);
    const disc = Number(c.discount || 0);
    const gstPct = Number(c.gst_percentage || 0);

    const taxable = Math.max(0, pkg + other - disc);
    const gstAmt = Math.round(taxable * (gstPct / 100));
    const finalTotal = c.manual_override && canOverridePrice ? Number(c.final_total || 0) : taxable + gstAmt;
    const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
    return {
      gst_amount: gstAmt,
      final_total: finalTotal,
      per_person_cost: Math.round(finalTotal / pax),
    };
  };

  const calculatedDiscountTotals = useMemo(() => {
    if (discountTiers.length === 0) return calculatedTotals;
    return calcTierTotals(discountTiers[discountTiers.length - 1]);
  }, [discountTiers, form.adults, form.children, canOverridePrice, calculatedTotals]);

  const activeTotals = discountMode && discountTiers.length > 0 ? calculatedDiscountTotals : calculatedTotals;

  // Debounced Auto-save when editing existing itinerary
  useEffect(() => {
    if (isInitialLoad.current || !form.id || !form.customer || !form.title) return;
    const timer = setTimeout(async () => {
      try {
        setAutoSaveStatus("Auto-saving...");
        await api.patch(`/itineraries/${form.id}/`, buildPayload(form));
        setAutoSaveStatus("Saved");
        setTimeout(() => setAutoSaveStatus(""), 2000);
      } catch {
        setAutoSaveStatus("");
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [form]);

  const buildPayload = (data: Itinerary) => {
    const { cover_image: _ci, ...rest } = data;
    return {
      ...rest,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
      days: (data.days || []).map((d) => ({ ...d, date: d.date || null })),
      customer: Number(data.customer),
      cost: {
        ...data.cost,
        package_cost: Number(data.cost?.package_cost || 0),
        gst_percentage: Number(data.cost?.gst_percentage || 0),
        other_charges: Number(data.cost?.other_charges || 0),
        discount: Number(data.cost?.discount || 0),
        accommodation_cost: Number(data.cost?.accommodation_cost || 0),
        transportation_cost: Number(data.cost?.transportation_cost || 0),
        food_cost: Number(data.cost?.food_cost || 0),
        additional_activities_cost: Number(data.cost?.additional_activities_cost || 0),
        gst_amount: activeTotals.gst_amount,
        final_total: activeTotals.final_total,
        per_person_cost: activeTotals.per_person_cost,
      },
    };
  };

  const saveDraft = async (): Promise<number | null> => {
    if (!form.customer) {
      setError("Please select or create a customer in Step 1.");
      setStep(0);
      return null;
    }
    if (!form.title.trim()) {
      setError("Please enter a trip title in Step 2.");
      setStep(1);
      return null;
    }
    setSaving(true);
    setError("");
    try {
      const payload = buildPayload(form);
      if (form.id) {
        const res = await api.put(`/itineraries/${form.id}/`, payload);
        setForm(res.data);
        setWarnings(res.data.consistency_warnings || []);
        return res.data.id;
      } else {
        const res = await api.post("/itineraries/", payload);
        setForm(res.data);
        setWarnings(res.data.consistency_warnings || []);
        navigate(`/itineraries/${res.data.id}/edit`, { replace: true });
        return res.data.id;
      }
    } catch (err: any) {
      setError(JSON.stringify(err.response?.data || "Failed to save itinerary."));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const loadPreview = async () => {
    const savedId = await saveDraft();
    if (!savedId) return;
    const res = await api.get(`/itineraries/${savedId}/preview/`);
    setPreviewData(res.data.snapshot);
    setWarnings(res.data.consistency_warnings || []);
  };

  const handleNext = async () => {
    if (step === 0 && !form.customer) {
      setError("Please select or create a customer first.");
      return;
    }
    if (step === 1 && !form.title.trim()) {
      setError("Please enter a Trip Title.");
      return;
    }
    setError("");
    const nextStep = step === 1 ? 3 : Math.min(STEPS.length - 1, step + 1);
    setStep(nextStep);
    if (nextStep === 7) {
      await loadPreview();
    }
  };

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.post("/customers/", quickCust);
    setCustomers([res.data, ...customers]);
    setForm({ ...form, customer: res.data.id });
    setShowQuickCust(false);
    setQuickCust({ name: "", mobile: "", email: "", address: "" });
  };

  const _handleDateChange = (field: "start_date" | "end_date", val: string) => {
    void _handleDateChange;
    const nextStart = field === "start_date" ? val || null : form.start_date;
    let nextEnd = field === "end_date" ? val || null : form.end_date;
    if (field === "start_date" && nextStart) {
      const n = Math.max(0, Number(form.number_of_nights || 0));
      nextEnd = new Date(new Date(nextStart).getTime() + n * 86400000).toISOString().slice(0, 10);
    }
    setForm({ ...form, start_date: nextStart, end_date: nextEnd });
  };

  const _handleCoverUpload = async (file: File) => {
    void _handleCoverUpload;
    if (!form.id) {
      const savedId = await saveDraft();
      if (!savedId) return;
    }
    const targetId = form.id;
    if (!targetId) return;
    const fd = new FormData();
    fd.append("cover_image", file);
    const res = await api.patch(`/itineraries/${targetId}/`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setForm({ ...form, cover_image: res.data.cover_image });
  };

  // Day-wise helpers
  const addDay = () => {
    const nextNum = Math.max(0, ...form.days.map((d) => Number(d.day_number) || 0)) + 1;
    const newDay: ItineraryDay = {
      day_number: nextNum,
      date: null,
      title: `Day ${nextNum}`,
      starting_location: "",
      pickup_details: "",
      transfer_details: "",
      activities_summary: "",
      breakfast_details: "Breakfast",
      lunch_details: "",
      dinner_details: "",
      hotel_checkin: "",
      hotel_checkout: "",
      night_stay: "Night Stay in Hotel",
      notes: "",
      places: [],
    };
    setForm({ ...form, days: [...form.days, newDay] });
  };

  const duplicateDay = (idx: number) => {
    const src = form.days[idx];
    const copy: ItineraryDay = {
      ...JSON.parse(JSON.stringify(src)),
      day_number: form.days.length + 1,
      title: `${src.title} (Copy)`,
    };
    const nextDays = [...form.days, copy];
    setForm({ ...form, days: nextDays });
  };

  const removeDay = (idx: number) => {
    const nextDays = form.days
      .filter((_, i) => i !== idx)
      .map((d, i) => ({ ...d, day_number: d.day_number === 0 ? 0 : i + (form.days.some((x) => x.day_number === 0) ? 0 : 1) }));
    setForm({ ...form, days: nextDays });
  };

  const updateDay = (idx: number, patch: Partial<ItineraryDay>) => {
    const next = [...form.days];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, days: next });
  };

  const addMasterPlaceToDay = (dayIdx: number, tp: TouristPlace) => {
    const next = [...form.days];
    const places = [...next[dayIdx].places];
    places.push({
      tourist_place: tp.id,
      name: tp.name,
      description: tp.description,
      location: tp.location,
      duration: tp.approximate_duration,
      notes: tp.notes,
      images: (tp.images || []).map((im) => im.image),
      sort_order: places.length,
    });
    next[dayIdx] = { ...next[dayIdx], places };
    setForm({ ...form, days: next });
  };

  const addCustomPlaceToDay = (dayIdx: number) => {
    const next = [...form.days];
    const places = [...next[dayIdx].places];
    places.push({
      tourist_place: null,
      name: "New Sightseeing Place",
      description: "",
      location: "",
      duration: "",
      notes: "",
      images: [],
      sort_order: places.length,
    });
    next[dayIdx] = { ...next[dayIdx], places };
    setForm({ ...form, days: next });
  };

  const uploadPlaceImage = async (dayIdx: number, placeIdx: number, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await api.post("/itineraries/upload-media/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const next = [...form.days];
    const places = [...next[dayIdx].places];
    places[placeIdx] = { ...places[placeIdx], images: [...(places[placeIdx].images || []), res.data.url] };
    next[dayIdx] = { ...next[dayIdx], places };
    setForm({ ...form, days: next });
  };

  const handlePlaceDrop = (dayIdx: number, targetPlaceIdx: number) => {
    if (!dragState || dragState.dayIdx !== dayIdx || dragState.placeIdx === targetPlaceIdx) return;
    const next = [...form.days];
    const places = [...next[dayIdx].places];
    const [moved] = places.splice(dragState.placeIdx, 1);
    places.splice(targetPlaceIdx, 0, moved);
    next[dayIdx] = {
      ...next[dayIdx],
      places: places.map((p, i) => ({ ...p, sort_order: i })),
    };
    setForm({ ...form, days: next });
    setDragState(null);
  };

  const handlePublish = async () => {
    const savedId = await saveDraft();
    if (!savedId) return;
    setPublishing(true);
    setError("");
    try {
      const res = await api.post(`/itineraries/${savedId}/publish/`, {
        confirm_warnings: form.consistency_confirmed,
      });
      setPublishResult({ share_token: res.data.share_token, version: res.data.version });
      setForm((prev) => ({
        ...prev,
        status: "PUBLISHED",
        current_version: res.data.version,
        active_share_token: res.data.share_token,
      }));
    } catch (err: any) {
      if (err.response?.status === 409) {
        setWarnings(err.response.data.consistency_warnings || []);
        setError("Please review the consistency warnings below and check the confirmation box before publishing.");
      } else {
        setError(err.response?.data?.detail || "Publish failed.");
      }
    } finally {
      setPublishing(false);
    }
  };

  const handlePreviewPDF = async () => {
    const savedId = await saveDraft();
    if (!savedId) return;
    setPdfPreviewLoading(true);
    try {
      const res = await api.get(`/pdf/internal/${savedId}/`, {
        params: { pages: pdfPages, cartoon_pos: cartoonPos, cartoon_x: cartoonXY.x, cartoon_y: cartoonXY.y },
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/pdf" });
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(URL.createObjectURL(blob));
    } finally {
      setPdfPreviewLoading(false);
    }
  };

  const closePdfPreview = () => {
    if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    setPdfPreviewUrl(null);
  };

  const handleDownloadPDF = async () => {
    const savedId = await saveDraft();
    if (!savedId) return;
    const res = await api.get(`/pdf/internal/${savedId}/`, {
      params: { pages: pdfPages },
      responseType: "blob",
    });
    const suffix = pdfPages === "auto" ? "" : `_${pdfPages}page`;
    downloadBlob(res.data, `${form.itinerary_code || "itinerary"}${suffix}.pdf`);
  };

  if (loading) {
    return <div className="text-center py-5"><div className="spinner-border text-navy" /></div>;
  }

  const filteredPlaces = touristPlaces.filter((p) =>
    !placeSearch ||
    p.name.toLowerCase().includes(placeSearch.toLowerCase()) ||
    p.destination_name.toLowerCase().includes(placeSearch.toLowerCase())
  );

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="fw-bold text-navy mb-0">
            {form.id ? `Edit Itinerary (${form.itinerary_code})` : "New Itinerary Builder"}
          </h4>
          <small className="text-muted">
            {autoSaveStatus && <span className="text-teal me-2"><i className="bi bi-cloud-check me-1" />{autoSaveStatus}</span>}
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </small>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={saveDraft} disabled={saving}>
            <i className="bi bi-save me-1" /> {saving ? "Saving..." : "Save Draft"}
          </button>
          <div className="d-flex align-items-center gap-2">
            <CustomSelect
              style={{ minWidth: 165 }}
              value={pdfPages}
              options={[
                { value: "auto", label: "Auto Pages" },
                { value: "1", label: "Single Page PDF" },
                { value: "2", label: "Double Page PDF" },
                { value: "3", label: "Triple Page PDF" },
              ]}
              onChange={(val) => setPdfPages(val as any)}
            />
            <button className="btn btn-outline-dark btn-sm" onClick={handlePreviewPDF} disabled={pdfPreviewLoading}>
              <i className="bi bi-file-earmark-pdf me-1" /> {pdfPreviewLoading ? "Loading PDF..." : "Preview PDF"}
            </button>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="saas-card p-2 mb-4 overflow-auto">
        <div className="d-flex gap-1 flex-nowrap">
          {STEPS.map((label, idx) => {
            if (idx === 2) return null;
            const displayNum = idx > 2 ? idx : idx + 1;
            return (
            <button
              key={label}
              type="button"
              onClick={async () => {
                if (idx === 7) loadPreview();
                setStep(idx);
                if (idx === 6) await loadPreview();
              }}
              className={`btn btn-sm text-nowrap flex-fill ${
                step === idx ? "btn-navy" : idx < step ? "btn-light text-teal fw-medium" : "btn-light text-muted"
              }`}
            >
              {displayNum}. {label}
            </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 mb-3 rounded-3 shadow-sm border-start border-4 border-danger"
          style={{ backgroundColor: "#FEF2F2", color: "#991B1B", border: "1px solid #FECACA", fontSize: "0.88rem" }}
        >
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-exclamation-triangle-fill text-danger" />
            <span className="fw-medium">{error}</span>
          </div>
          <button type="button" className="btn-close btn-sm" style={{ fontSize: "0.7rem" }} onClick={() => setError("")} />
        </div>
      )}

      {/* STEP 1: Customer Details */}
      {step === 0 && (
        <div className="saas-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-navy mb-0">Step 1: Customer Details</h6>
            <button type="button" className="btn btn-sm btn-outline-teal border" onClick={() => setShowQuickCust(!showQuickCust)}>
              + Quick Add Customer
            </button>
          </div>

          {showQuickCust && (
            <form onSubmit={handleQuickCustomer} className="bg-light border rounded p-3 mb-3">
              <div className="row g-2">
                <div className="col-md-3">
                  <input className="form-control form-control-sm" placeholder="Customer Name *" value={quickCust.name} onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })} required />
                </div>
                <div className="col-md-3">
                  <input className="form-control form-control-sm" placeholder="Mobile *" value={quickCust.mobile} onChange={(e) => setQuickCust({ ...quickCust, mobile: e.target.value })} required />
                </div>
                <div className="col-md-3">
                  <input type="email" className="form-control form-control-sm" placeholder="Email" value={quickCust.email} onChange={(e) => setQuickCust({ ...quickCust, email: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <button type="submit" className="btn btn-navy btn-sm w-100">Create &amp; Select</button>
                </div>
              </div>
            </form>
          )}

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-medium">Select Customer *</label>
              <CustomSelect
                value={form.customer ? String(form.customer) : ""}
                placeholder="Choose Customer"
                options={[
                  { value: "", label: "Choose Customer" },
                  ...customers.map((c) => ({ value: String(c.id), label: `${c.name} (${c.mobile})` })),
                ]}
                onChange={(val) => setForm({ ...form, customer: val ? Number(val) : "" })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Follow-up Employee</label>
              <CustomSelect
                value={form.followup_employee ? String(form.followup_employee) : ""}
                placeholder="Choose Advisor"
                options={[
                  { value: "", label: "Choose Advisor" },
                  ...employees.map((emp) => ({ value: String(emp.id), label: `${emp.full_name} (${emp.employee_code})` })),
                ]}
                onChange={(val) => setForm({ ...form, followup_employee: val ? Number(val) : null })}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Trip Details */}
      {step === 1 && (
        <div className="saas-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-navy mb-0">Step 2: Trip Details</h6>
          </div>
          <div className="row g-3">
            <div className="col-md-3">
              <label className="form-label small fw-medium">Date</label>
              <CustomDatePicker value={form.start_date || ""} onChange={(val) => setForm({ ...form, start_date: val || null })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Itinerary Code</label>
              <input
                className="form-control form-control-sm bg-light fw-semibold"
                readOnly
                value={
                  form.itinerary_code ||
                  (form as any).package_code ||
                  (() => {
                    const now = new Date();
                    const mm = String(now.getMonth() + 1).padStart(2, "0");
                    const yyyy = now.getFullYear();
                    return `NAJ${mm}${yyyy}_${String(nextCodeNum).padStart(3, "0")}`;
                  })()
                }
              />
            </div>
            <div className="col-md-6 position-relative">
              <label className="form-label small fw-medium">Destination</label>
              {(() => {
                const selectedNames = (form.destination_name || "")
                  .split(/\s*[-–,]\s*/)
                  .map((s) => s.trim())
                  .filter(Boolean);
                const filteredDests = destinations.filter((d) =>
                  d.name.toLowerCase().includes(destSearch.trim().toLowerCase())
                );
                return (
                  <>
                    <button
                      type="button"
                      className="form-select form-select-sm text-start text-truncate"
                      onClick={() => setDestDropdownOpen((o) => !o)}
                    >
                      {selectedNames.length > 0 ? selectedNames.join(" - ") : "Select Destinations"}
                    </button>
                    {destDropdownOpen && (
                      <div
                        className="position-absolute start-0 end-0 bg-white border rounded-3 shadow p-2 mt-1"
                        style={{ zIndex: 1050, minWidth: 240 }}
                      >
                        <input
                          type="text"
                          className="form-control form-control-sm mb-2"
                          placeholder="Search destination..."
                          value={destSearch}
                          onChange={(e) => setDestSearch(e.target.value)}
                          autoFocus
                        />
                        <div className="d-flex flex-column gap-1" style={{ maxHeight: 210, overflowY: "auto" }}>
                          {filteredDests.map((d) => {
                            const isChecked = selectedNames.some((s) => s.toLowerCase() === d.name.toLowerCase());
                            return (
                              <label
                                key={d.id}
                                className="d-flex align-items-center gap-2 px-2 py-1 rounded-2"
                                style={{
                                  cursor: "pointer",
                                  fontSize: "0.85rem",
                                  backgroundColor: isChecked ? "#eff6ff" : "transparent",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {
                                    const nextNames = isChecked
                                      ? selectedNames.filter((s) => s.toLowerCase() !== d.name.toLowerCase())
                                      : [...selectedNames, d.name];
                                    const joined = nextNames.join(" - ");
                                    const day0 = form.days.find((x) => x.day_number === 0);
                                    const regular = form.days.filter((x) => x.day_number > 0);
                                    const targetCount = Math.max(regular.length, nextNames.length, 1);
                                    const nextRegular = Array.from({ length: targetCount }, (_, i) => {
                                      const base = regular[i] || {
                                        day_number: i + 1,
                                        date: "",
                                        title: `Day ${i + 1}`,
                                        starting_location: "",
                                        pickup_details: "",
                                        transfer_details: "",
                                        activities_summary: "",
                                        breakfast_details: "",
                                        lunch_details: "",
                                        dinner_details: "",
                                        hotel_checkin: "",
                                        hotel_checkout: "",
                                        night_stay: "",
                                        notes: "",
                                        places: [],
                                      };
                                      return nextNames[i] ? { ...base, title: nextNames[i] } : base;
                                    });
                                    const nextDays = day0 ? [day0, ...nextRegular] : nextRegular;
                                    setForm({
                                      ...form,
                                      destination_name: joined,
                                      title: joined || form.title,
                                      number_of_days: nextRegular.length,
                                      number_of_nights: Math.max(0, nextRegular.length - 1),
                                      days: nextDays,
                                    });
                                    setDayLocs((prev: Record<number, string[]>) => {
                                      const updated = { ...prev };
                                      nextDays.forEach((dy, idx) => {
                                        if (dy.day_number > 0) {
                                          const rIdx = dy.day_number - 1;
                                          if (nextNames[rIdx]) updated[idx] = [nextNames[rIdx]];
                                        }
                                      });
                                      return updated;
                                    });
                                  }}
                                />
                                <span>{d.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">Nights</label>
              <input
                type="number"
                min={0}
                className="form-control form-control-sm"
                value={form.number_of_nights}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    setForm({ ...form, number_of_nights: "" as any });
                    return;
                  }
                  const n = Math.max(0, Number(raw) || 0);
                  const d = n + 1;
                  const day0 = form.days.find((x) => x.day_number === 0);
                  const regular = form.days.filter((x) => x.day_number > 0);
                  const nextRegular = Array.from({ length: Math.min(d, 30) }, (_, i) =>
                    regular[i]
                      ? { ...regular[i], day_number: i + 1 }
                      : {
                          day_number: i + 1,
                          date: "",
                          title: i === d - 1 && d > 1 ? "Departure" : `Day ${i + 1}`,
                          starting_location: "",
                          pickup_details: "",
                          transfer_details: "",
                          activities_summary: "",
                          breakfast_details: "",
                          lunch_details: "",
                          dinner_details: "",
                          hotel_checkin: "",
                          hotel_checkout: "",
                          night_stay: "",
                          notes: "",
                          places: [],
                        }
                  );
                  setForm({
                    ...form,
                    number_of_nights: n,
                    number_of_days: d,
                    days: day0 ? [day0, ...nextRegular] : nextRegular,
                  });
                }}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">Days</label>
              <input
                type="number"
                min={1}
                className="form-control form-control-sm"
                value={form.number_of_days}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    setForm({ ...form, number_of_days: "" as any });
                    return;
                  }
                  const d = Math.max(1, Number(raw) || 1);
                  const n = Math.max(0, d - 1);
                  const day0 = form.days.find((x) => x.day_number === 0);
                  const regular = form.days.filter((x) => x.day_number > 0);
                  const nextRegular = Array.from({ length: Math.min(d, 30) }, (_, i) =>
                    regular[i]
                      ? { ...regular[i], day_number: i + 1 }
                      : {
                          day_number: i + 1,
                          date: "",
                          title: i === d - 1 && d > 1 ? "Departure" : `Day ${i + 1}`,
                          starting_location: "",
                          pickup_details: "",
                          transfer_details: "",
                          activities_summary: "",
                          breakfast_details: "",
                          lunch_details: "",
                          dinner_details: "",
                          hotel_checkin: "",
                          hotel_checkout: "",
                          night_stay: "",
                          notes: "",
                          places: [],
                        }
                  );
                  setForm({
                    ...form,
                    number_of_days: d,
                    number_of_nights: n,
                    days: day0 ? [day0, ...nextRegular] : nextRegular,
                  });
                }}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">
                {(form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College"))
                  ? "Students"
                  : form.travel_type?.startsWith("Corporate")
                  ? "Employees"
                  : form.travel_type === "Friends"
                  ? "Friends"
                  : "Adults"}
              </label>
              <input
                type="number"
                min={1}
                className="form-control form-control-sm"
                value={form.adults}
                onChange={(e) => setForm({ ...form, adults: e.target.value === "" ? ("" as any) : Number(e.target.value) })}
              />
            </div>
            {((form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College")) || form.travel_type?.startsWith("Family")) && (
              <div className="col-md-2">
                <label className="form-label small fw-medium">
                  {(form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College")) ? "Teachers / Staffs" : "Children"}
                </label>
                <input
                  type="number"
                  min={0}
                  className="form-control form-control-sm"
                  value={form.children}
                  onChange={(e) => setForm({ ...form, children: e.target.value === "" ? ("" as any) : Number(e.target.value) })}
                />
              </div>
            )}
            {form.travel_type?.startsWith("Family") && (
              <div className="col-md-2">
                <label className="form-label small fw-medium">Infants</label>
                <input
                  type="number"
                  min={0}
                  className="form-control form-control-sm"
                  value={form.infants}
                  onChange={(e) => setForm({ ...form, infants: e.target.value === "" ? ("" as any) : Number(e.target.value) })}
                />
              </div>
            )}
            <div className="col-md-4">
              <label className="form-label small fw-medium">Tour Type</label>
              <CustomSelect
                value={form.travel_type}
                options={[
                  { value: "School Tours", label: "School Tours" },
                  { value: "College Tours", label: "College Tours" },
                  { value: "Corporate Tours", label: "Corporate Tours" },
                  { value: "Family Tours", label: "Family Tours" },
                  { value: "Friends", label: "Friends" },
                ]}
                onChange={(val) => {
                  const t = String(val);
                  const summary = (t.startsWith("School") || t.startsWith("College"))
                    ? `${form.adults} Students${form.children ? `, ${form.children} Teachers` : ""}`
                    : t.startsWith("Corporate")
                    ? `${form.adults} Employees`
                    : t === "Friends"
                    ? `${form.adults} Friends`
                    : `${form.adults} Adults${form.children ? `, ${form.children} Children` : ""}${form.infants ? `, ${form.infants} Infants` : ""}`;
                  setForm({
                    ...form,
                    travel_type: t,
                    cost: { ...form.cost, passengers_summary: summary },
                  });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Day-wise Itinerary Builder */}
      {step === 3 && (
        <div className="d-flex flex-column gap-3">
          <div className="saas-card p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <h6 className="fw-bold text-navy mb-0">Step 3: Day-wise Itinerary Builder</h6>
              <small className="text-muted">Click a day to expand and build your plan</small>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search places by name..."
                value={placeSearch}
                onChange={(e) => setPlaceSearch(e.target.value)}
                style={{ width: 230 }}
              />
              {false && (
              <>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm text-nowrap"
                onClick={() => {
                  const day0 = {
                    day_number: 0,
                    date: null,
                    title: "Departure Transit",
                    starting_location: form.starting_location,
                    pickup_details: "",
                    transfer_details: "",
                    activities_summary: "",
                    breakfast_details: "",
                    lunch_details: "",
                    dinner_details: "",
                    hotel_checkin: "",
                    hotel_checkout: "",
                    night_stay: "",
                    notes: "",
                    places: [],
                  };
                  setForm({ ...form, days: [day0, ...form.days] });
                }}
              >
                + Departure Transit (Day 00)
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm text-nowrap"
                onClick={() => {
                  const maxDay = form.days.reduce((m, d) => Math.max(m, d.day_number), 0);
                  const returnDay = {
                    day_number: maxDay + 1,
                    date: null,
                    title: "Return Transit",
                    starting_location: "",
                    pickup_details: "",
                    transfer_details: "",
                    activities_summary: "",
                    breakfast_details: "",
                    lunch_details: "",
                    dinner_details: "",
                    hotel_checkin: "",
                    hotel_checkout: "",
                    night_stay: "",
                    notes: "",
                    places: [],
                  };
                  setForm({ ...form, days: [...form.days, returnDay] });
                }}
              >
                + Return Transit
              </button>
              </>
              )}
              {!form.days.some((d) => d.day_number === 0) && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm text-nowrap"
                  onClick={() => {
                    const day0: any = {
                      day_number: 0,
                      date: "",
                      title: "Departure",
                      starting_location: form.starting_location || "",
                      pickup_details: "",
                      transfer_details: "",
                      activities_summary: "> Departure from Coimbatore — Begin your exciting journey!",
                      breakfast_details: "",
                      lunch_details: "",
                      dinner_details: "",
                      hotel_checkin: "",
                      hotel_checkout: "",
                      night_stay: "",
                      notes: "",
                      places: [],
                      transit_legs: [],
                    };
                    setForm({ ...form, days: [day0, ...form.days] });
                    setExpandedDays((prev) => ({ ...prev, 0: true }));
                  }}
                >
                  + Add Day 0
                </button>
              )}
              <button type="button" className="btn btn-navy btn-sm text-nowrap" onClick={addDay}>
                + Add Day
              </button>
            </div>
          </div>

          {form.days.map((day, dIdx) => {
            const isExpanded = !!expandedDays[dIdx];
            return (
            <div key={dIdx} className="saas-card overflow-hidden">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setExpandedDays((prev) => ({ ...prev, [dIdx]: !prev[dIdx] }))}
                className="d-flex justify-content-between align-items-center bg-white"
                style={{ cursor: "pointer", minHeight: 52 }}
              >
                <div className="d-flex align-items-center gap-3 flex-wrap">
                  <span
                    className="d-inline-flex align-items-center gap-2 text-white fw-bold px-3"
                    style={{
                      background: "linear-gradient(135deg, #6D28D9 0%, #7C3AED 100%)",
                      minHeight: 52,
                      fontSize: "0.85rem",
                    }}
                  >
                    <i className={`bi ${isExpanded ? "bi-chevron-down" : "bi-chevron-right"}`} />
                    Day {day.day_number === 0 ? 0 : dIdx + (form.days.some((x) => x.day_number === 0) ? 0 : 1)}
                  </span>
                  <span className="fw-bold text-navy" style={{ fontSize: "0.95rem" }}>
                    {day.title || `Day ${day.day_number} Plan`}
                  </span>
                  {day.starting_location && (
                    <span className="badge rounded-pill bg-info-subtle text-info-emphasis border border-info-subtle px-2 py-1" style={{ fontSize: "0.75rem" }}>
                      {day.starting_location}
                    </span>
                  )}
                </div>
                <div className="d-flex align-items-center gap-2 pe-3" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => duplicateDay(dIdx)}>
                    <i className="bi bi-copy me-1" /> Duplicate
                  </button>
                  {form.days.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 32, height: 32 }}
                      title="Delete Day"
                      onClick={() => removeDay(dIdx)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && (
              <div className="p-4 pt-3 border-top">

              <div className="row g-3 mb-4">
                <div className="col-md-5">
                  <label className="form-label small mb-0">Day Title</label>
                  <input className="form-control form-control-sm" value={day.title} onChange={(e) => updateDay(dIdx, { title: e.target.value })} />
                </div>
                <div className="col-12">
                  <div className="d-none">
                    {[
                      { label: "+ Arrival", val: `Arrival in ${day.starting_location || form.destination_name || "Destination"}` },
                      { label: "+ Leisure", val: "Day at Leisure" },
                      { label: "+ Sightseeing", val: `${day.starting_location || form.destination_name || "Local"} Sightseeing` },
                      { label: "+ Stay", val: `Overnight Stay in ${day.starting_location || form.destination_name || "Hotel"}` },
                      { label: "+ Departure", val: `Departure from ${day.starting_location || form.destination_name || "Destination"}` },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        className="btn btn-sm btn-outline-secondary py-0 px-2"
                        style={{ fontSize: "0.75rem" }}
                        onClick={() => updateDay(dIdx, { title: chip.val })}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  {false && (
                  <div className="d-flex flex-wrap align-items-center gap-2 p-2 rounded border bg-light mb-2" style={{ borderLeft: "4px solid #7C3AED" }}>
                    <span className="fw-bold text-navy" style={{ fontSize: "0.72rem", letterSpacing: "0.4px" }}>QUICK SENTENCE BUILDER:</span>
                    {[
                      { mode: 1 as const, label: "1. Arrival + Sightseeing" },
                      { mode: 2 as const, label: "2. Sightseeing / Departure Drop" },
                      { mode: 3 as const, label: "3. Arrival + Leisure" },
                    ].map((tpl) => {
                      const active = sbOpen?.dayIdx === dIdx && sbOpen?.mode === tpl.mode;
                      if (day.day_number === 0) return null;
                    return (
                        <button
                          key={tpl.mode}
                          type="button"
                          className={`btn btn-sm py-0 px-2 ${active ? "btn-primary" : "btn-outline-primary"}`}
                          style={{ fontSize: "0.75rem" }}
                          onClick={() => {
                            if (active) {
                              setSbOpen(null);
                              return;
                            }
                            setSbOpen({ dayIdx: dIdx, mode: tpl.mode });
                            setSbPickup(tpl.mode === 2 ? "Hotel after breakfast" : "Airport");
                            setSbVehicle(form.vehicles?.[0]?.vehicle_name || vehicles?.[0]?.name || "Private Vehicle");
                            setSbHotel(form.hotels?.[0]?.hotel_name || hotels?.[0]?.name || "Hotel");
                            setSbPlaces([]);
                          }}
                        >
                          {tpl.label}
                        </button>
                      );
                    })}
                  </div>
                  )}
                  {sbOpen?.dayIdx === dIdx && (() => {
                    const placesStr = sbPlaces.length > 0 ? ` (${sbPlaces.join(", ")})` : "";
                    const rawLines =
                      sbOpen.mode === 1
                        ? [
                            `Pickup from ${sbPickup} by ${sbVehicle}, transfer to ${sbHotel} and check-in.`,
                            `Later proceed for local sightseeing${placesStr}.`,
                          ]
                        : sbOpen.mode === 2
                        ? [
                            `Proceed from ${sbPickup} by ${sbVehicle} for local sightseeing${placesStr}.`,
                            `${sbDrop}.`,
                          ]
                        : [
                            `Pickup from ${sbPickup} by ${sbVehicle}, transfer to ${sbHotel} and check-in.`,
                            `${sbLeisure}.`,
                          ];
                    const previewText = sbFormat === "keypoints" ? rawLines.map((l) => `• ${l}`).join("\n") : rawLines.join(" ");
                    const filteredSbPlaces = touristPlaces.filter((p: any) => {
                      const tokens = (form.destination_name || "").split(/\s*[-–,]\s*/).map((s) => s.trim().toLowerCase()).filter(Boolean);
                      if (tokens.length === 0) return true;
                      return tokens.some((t) => (p.destination_name || "").toLowerCase().includes(t));
                    });
                    if (day.day_number === 0) return null;
                    return (
                      <div className="p-3 rounded border bg-white mb-2 shadow-sm">
                        <div className="row g-2 mb-2">
                          <div className="col-md-4">
                            <label className="form-label small fw-medium mb-1">
                              {sbOpen.mode === 2 ? "Start / Pickup From" : "Arrival / Pickup Point"}
                            </label>
                            <select className="form-select form-select-sm" value={sbPickup} onChange={(e) => setSbPickup(e.target.value)}>
                              {(sbOpen.mode === 2
                                ? ["Hotel after breakfast", "Hotel after checkout", form.starting_location || "Pickup Point"]
                                : ["Airport", "Railway Station", "Bus Stand", form.starting_location || "City Center"]
                              ).map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small fw-medium mb-1">Vehicle Name</label>
                            <select className="form-select form-select-sm" value={sbVehicle} onChange={(e) => setSbVehicle(e.target.value)}>
                              {Array.from(new Set([
                                ...(form.vehicles || []).map((v: any) => v.vehicle_name).filter(Boolean),
                                ...vehicles.map((v: any) => v.name).filter(Boolean),
                              ])).map((vn) => (
                                <option key={vn} value={vn}>{vn}</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small fw-medium mb-1">
                              {sbOpen.mode === 2 ? "Drop / End Point" : "Hotel Check-in"}
                            </label>
                            {sbOpen.mode === 2 ? (
                              <select className="form-select form-select-sm" value={sbDrop} onChange={(e) => setSbDrop(e.target.value)}>
                                {[
                                  "Return to hotel for overnight stay",
                                  "Airport Drop for return journey",
                                  "Railway Station Drop for return journey",
                                  "Bus Stand Drop for return journey",
                                ].map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <select className="form-select form-select-sm" value={sbHotel} onChange={(e) => setSbHotel(e.target.value)}>
                                {Array.from(new Set([
                                  ...(form.hotels || []).map((h: any) => h.hotel_name).filter(Boolean),
                                  ...hotels.map((h: any) => h.name).filter(Boolean),
                                ])).map((hn) => (
                                  <option key={hn} value={hn}>{hn}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>

                        {sbOpen.mode === 3 ? (
                          <div className="row g-2 mb-2">
                            <div className="col-md-6">
                              <label className="form-label small fw-medium mb-1">Leisure Preset</label>
                              <select className="form-select form-select-sm" value={sbLeisure} onChange={(e) => setSbLeisure(e.target.value)}>
                                {[
                                  "Evening free for leisure and relaxation at the hotel",
                                  "Rest of the day free for shopping and local exploration",
                                  "Enjoy resort amenities and evening campfire",
                                ].map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            </div>
                            <div className="col-md-6">
                              <label className="form-label small fw-medium mb-1">Leisure Description (Editable)</label>
                              <input className="form-control form-control-sm" value={sbLeisure} onChange={(e) => setSbLeisure(e.target.value)} />
                            </div>
                          </div>
                        ) : (
                          <div className="d-none">
                            {filteredSbPlaces.slice(0, 18).map((p: any) => {
                              const picked = sbPlaces.includes(p.name);
                              if (day.day_number === 0) return null;
                    return (
                                <button
                                  key={p.id}
                                  type="button"
                                  className={`btn btn-sm py-0 px-2 ${picked ? "btn-success" : "btn-outline-secondary"}`}
                                  style={{ fontSize: "0.73rem" }}
                                  onClick={() => setSbPlaces((prev) => (picked ? prev.filter((x) => x !== p.name) : [...prev, p.name]))}
                                >
                                  {picked ? `✓ ${p.name}` : `+ ${p.name}`}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="p-2 rounded border bg-light mb-2">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <span className="small fw-bold text-navy">Sentence Preview:</span>
                            <div className="d-flex gap-3 small">
                              <label className="d-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                <input type="checkbox" checked={sbFormat === "paragraph"} onChange={() => setSbFormat("paragraph")} /> Paragraph
                              </label>
                              <label className="d-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                <input type="checkbox" checked={sbFormat === "keypoints"} onChange={() => setSbFormat("keypoints")} /> Keypoints
                              </label>
                            </div>
                          </div>
                          <div className="small text-dark" style={{ whiteSpace: "pre-line" }}>{previewText}</div>
                        </div>

                        <div className="d-flex justify-content-end gap-2">
                          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSbOpen(null)}>Close</button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary fw-semibold"
                            onClick={() => {
                              const existing = (day.activities_summary || "").trim();
                              updateDay(dIdx, { activities_summary: existing ? `${existing}\n${previewText}` : previewText });
                              setSbOpen(null);
                            }}
                          >
                            + Add Sentence to Day Plan
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  {(() => {
                    const tripLocs = (form.destination_name || "")
                      .split(/\s*[-–,]\s*/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const availLocs = tripLocs.length > 0 ? tripLocs : destinations.slice(0, 6).map((d: any) => d.name);
                    const selectedLocs = dayLocs[dIdx] ?? tripLocs;
                    const isLocOpen = locSectionOpen[dIdx] ?? true;
                    const fmt = dayPlanFormat[dIdx] ?? "keypoints";
                    const filteredPlaces = touristPlaces
                      .filter((p: any) => {
                        if (selectedLocs.length === 0) return true;
                        return selectedLocs.some((loc) => (p.destination_name || "").toLowerCase().includes(loc.toLowerCase()));
                      })
                      .slice(0, 24);
                    if (day.day_number === 0) return null;
                    return (
                      <div className="rounded border bg-white overflow-hidden" style={{ borderLeft: "4px solid #0284C7" }}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setLocSectionOpen((prev) => ({ ...prev, [dIdx]: !isLocOpen }))}
                          className="d-flex justify-content-between align-items-center px-3 py-2 bg-light border-bottom"
                          style={{ cursor: "pointer" }}
                        >
                          <div className="d-flex align-items-center gap-2 fw-bold text-navy" style={{ fontSize: "0.78rem", letterSpacing: "0.3px" }}>
                            <i className={`bi ${isLocOpen ? "bi-chevron-up" : "bi-chevron-down"} text-primary`} />
                            LOCATION &amp; SIGHTSEEING
                          </div>
                          {selectedLocs.length > 0 && (
                            <span className="badge rounded-pill bg-white text-primary border border-primary-subtle px-2 py-1" style={{ fontSize: "0.72rem" }}>
                              {selectedLocs.join(" & ")}
                            </span>
                          )}
                        </div>
                        {isLocOpen && (
                          <div className="p-3">
                            <div className="fw-bold text-secondary mb-2" style={{ fontSize: "0.72rem", letterSpacing: "0.3px" }}>
                              SELECT LOCATIONS FOR DAY {day.day_number} (CAN SELECT MULTIPLE)
                            </div>
                            <div className="d-flex flex-wrap gap-2 mb-3">
                              {availLocs.map((loc) => {
                                const active = selectedLocs.includes(loc);
                                if (day.day_number === 0) return null;
                    return (
                                  <button
                                    key={loc}
                                    type="button"
                                    className={`btn btn-sm fw-semibold ${active ? "btn-primary" : "btn-outline-secondary"}`}
                                    style={{ fontSize: "0.76rem" }}
                                    onClick={() => {
                                      const next = active ? selectedLocs.filter((x) => x !== loc) : [...selectedLocs, loc];
                                      setDayLocs((prev) => ({ ...prev, [dIdx]: next }));
                                    }}
                                  >
                                    {active ? `✓ ${loc}` : `+ ${loc}`}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                              <div className="small fw-semibold text-navy">
                                Tourist Places / Sightseeing{selectedLocs.length > 0 ? ` in ${selectedLocs.join(" & ")}` : ""} (click to add / remove):
                              </div>
                              <div className="d-flex gap-3 small border rounded px-2 py-1 bg-light">
                                <label className="d-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                  <input
                                    type="checkbox"
                                    checked={fmt === "keypoints"}
                                    onChange={() => {
                                      setDayPlanFormat((prev) => ({ ...prev, [dIdx]: "keypoints" }));
                                      if ((day.activities_summary || "").trim()) {
                                        const lines = (day.activities_summary || "")
                                          .split(/\n|(?<=\.)\s+/)
                                          .map((l: string) => l.replace(/^[•\-\*>]\s*/, "").replace(/\.+$/, "").trim())
                                          .filter(Boolean);
                                        if (lines.length > 0) {
                                          updateDay(dIdx, { activities_summary: lines.map((l: string) => `> ${l}`).join("\n") });
                                        }
                                      }
                                    }}
                                  /> Keypoints
                                </label>
                                <label className="d-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                  <input
                                    type="checkbox"
                                    checked={fmt === "paragraph"}
                                    onChange={() => {
                                      setDayPlanFormat((prev) => ({ ...prev, [dIdx]: "paragraph" }));
                                      if ((day.activities_summary || "").trim()) {
                                        const lines = (day.activities_summary || "")
                                          .split(/\n/)
                                          .map((l: string) => l.replace(/^[•\-\*>]\s*/, "").replace(/\.+$/, "").trim())
                                          .filter(Boolean);
                                        if (lines.length > 0) {
                                          updateDay(dIdx, { activities_summary: `${lines.join(". ")}.` });
                                        }
                                      }
                                    }}
                                  /> Paragraph
                                </label>
                              </div>
                            </div>
                            <div className="d-flex flex-wrap gap-1">
                              {filteredPlaces.map((p: any) => {
                                const isAdded = (day.places || []).some((dp: any) => dp.place === p.id || dp.name === p.name);
                                if (day.day_number === 0) return null;
                    return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    className={`btn btn-sm py-1 px-2 ${isAdded ? "btn-success" : "btn-outline-primary"}`}
                                    style={{ fontSize: "0.75rem" }}
                                    onClick={() => {
                                      const currentPlaces = day.places || [];
                                      const nextPlaces = isAdded
                                        ? currentPlaces.filter((dp: any) => dp.place !== p.id && dp.name !== p.name)
                                        : [
                                            ...currentPlaces,
                                            {
                                              place: p.id,
                                              name: p.name,
                                              description: p.description || "",
                                              duration: p.default_duration || "1.5 hrs",
                                              notes: "",
                                              sort_order: currentPlaces.length,
                                            },
                                          ];
                                      const curSummary = (day.activities_summary || "").trimEnd();
                                      let nextSummary = curSummary;
                                      if (fmt === "keypoints") {
                                        if (isAdded) {
                                          const escaped = p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                                          const lines = curSummary
                                            .split("\n")
                                            .filter((ln: string) => !new RegExp(`^[•>]\\s*${escaped}\\s*$`).test(ln.trim()));
                                          if (nextPlaces.length === 0) {
                                            nextSummary = lines
                                              .filter((ln: string) => !/^[•>]\s*(Places to Visit|Sightseeing Starts From):\s*$/i.test(ln.trim()))
                                              .join("\n")
                                              .trim();
                                          } else {
                                            nextSummary = lines.join("\n").trim();
                                          }
                                        } else {
                                          const hasHeader = /^[•>]\s*(Places to Visit|Sightseeing Starts From):\s*$/im.test(curSummary);
                                          const addition = hasHeader
                                            ? `> ${p.name}`
                                            : `> Sightseeing Starts From:\n> ${p.name}`;
                                          nextSummary = curSummary ? `${curSummary}\n${addition}` : addition;
                                        }
                                      } else {
                                        const raw = curSummary
                                          .replace(/\s*(Places to Visit|Sightseeing Starts From):[^.\n]*\.?/gi, "")
                                          .trim();
                                        nextSummary = raw;
                                        if (nextPlaces.length > 0) {
                                          const placeNames = nextPlaces.map((np: any) => np.name).join(", ");
                                          const placesLine = `Sightseeing Starts From: ${placeNames}.`;
                                          nextSummary = raw
                                            ? /[.!?]$/.test(raw)
                                              ? `${raw} ${placesLine}`
                                              : `${raw}. ${placesLine}`
                                            : placesLine;
                                        }
                                      }
                                      updateDay(dIdx, { places: nextPlaces as any, activities_summary: nextSummary });
                                    }}
                                  >
                                    {isAdded ? `✓ ${p.name}` : `+ ${p.name}`}
                                  </button>
                                );
                              })}
                              {canOverridePrice && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-success py-1 px-2"
                                  style={{ fontSize: "0.75rem" }}
                                  onClick={() => {
                                    const matchedDest = destinations.find((d) =>
                                      selectedLocs.some((loc) => d.name.toLowerCase() === loc.toLowerCase())
                                    );
                                    setNewPlaceDestId(matchedDest ? matchedDest.id : destinations[0]?.id || "");
                                    setNewPlaceName("");
                                    setShowPlaceModal(true);
                                  }}
                                >
                                  + Add Place
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
                {(day.title === "Return Transit") && (
                  <div className="col-12">
                    <div className="border rounded p-2 bg-light">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                      <span className="small fw-semibold text-navy">Transit / Travel Legs</span>
                      <div className="d-flex flex-wrap gap-1">
                        {dIdx === form.days.length - 1 && (
                          <>
                            {["Full Day Train Travel", "Arrival", "Return"].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                style={{ fontSize: "0.72rem" }}
                                onClick={() => {
                                  const current = transitLegsByDay[dIdx] || [];
                                  syncTransitLegsToDay(dIdx, [
                                    ...current,
                                    { date: day.date || "", description: preset, vehicle_type: "Train", travel_mode: "Train" },
                                  ]);
                                }}
                              >
                                + {preset}
                              </button>
                            ))}
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm py-0 px-2"
                          style={{ fontSize: "0.72rem" }}
                          onClick={() => {
                            const current = transitLegsByDay[dIdx] || [];
                            syncTransitLegsToDay(dIdx, [
                              ...current,
                              { date: day.date || "", description: "", vehicle_type: "", travel_mode: "Train" },
                            ]);
                          }}
                        >
                          + Add Transit Leg
                        </button>
                      </div>
                    </div>
                    {(transitLegsByDay[dIdx] || []).map((leg, lIdx) => {
                      const legs = transitLegsByDay[dIdx] || [];
                      const updateLeg = (patch: Partial<typeof leg>) => {
                        const next = [...legs];
                        next[lIdx] = { ...next[lIdx], ...patch };
                        syncTransitLegsToDay(dIdx, next);
                      };
                      if (day.day_number === 0) return null;
                    return (
                        <div key={lIdx} className="row g-2 align-items-end mb-2">
                          <div className="col-md-2">
                            <label className="form-label small mb-0">Date *</label>
                            <CustomDatePicker value={leg.date} onChange={(val) => updateLeg({ date: val })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small mb-0">Description *</label>
                            <input
                              type="text"
                              required
                              className="form-control form-control-sm"
                              placeholder="e.g. Departure from Coimbatore to Chennai"
                              value={leg.description}
                              onChange={(e) => updateLeg({ description: e.target.value })}
                            />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label small mb-0">Vehicle Type *</label>
                            <input
                              type="text"
                              required
                              className="form-control form-control-sm"
                              placeholder="e.g. Sleeper / AC Sedan"
                              value={leg.vehicle_type}
                              onChange={(e) => updateLeg({ vehicle_type: e.target.value })}
                            />
                          </div>
                          <div className="col-md-2">
                            <label className="form-label small mb-0">Travel Mode *</label>
                            <CustomSelect
                              value={leg.travel_mode}
                              options={[
                                { value: "Train", label: "Train" },
                                { value: "Flight", label: "Flight" },
                                { value: "Bus", label: "Bus" },
                                { value: "Cab", label: "Cab" },
                              ]}
                              onChange={(val) => updateLeg({ travel_mode: val })}
                            />
                          </div>
                          <div className="col-md-1">
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm w-100"
                              onClick={() => syncTransitLegsToDay(dIdx, legs.filter((_, i) => i !== lIdx))}
                            >
                              &times;
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                )}
                {/* HOTEL & STAY Collapsible Card */}
                {false && !(day.day_number === 0 || day.title === "Return Transit") && (() => {
                  const isHotelOpen = !!hotelSectionOpen[dIdx];
                  const existingH: any = form.hotels?.[dIdx];
                  const meta = dayHotelMeta[dIdx] || {
                    hotelId: existingH?.hotel || null,
                    hotelName: existingH?.hotel_name || (day.hotel_checkin || "").replace(/^Check-in:\s*/i, "") || "",
                    season: hotelSeasonMode,
                    category: "3 Star",
                    mealPlan: existingH?.meal_plan || "CP (Breakfast)",
                    nights: Number(existingH?.number_of_nights || 1),
                    rate: 0,
                    sharings: [{ basis: existingH?.sharing_basis || "2 Bed Sharing", rooms: Number(existingH?.number_of_rooms || 1) }],
                  };
                  const oneDayCost = meta.sharings.reduce((s, r) => s + Number(r.rate ?? meta.rate ?? 0) * Math.max(1, Number(r.rooms || 1)), 0);
                  const locLabel = (dayLocs[dIdx]?.[0] || form.destination_name || "Destination").toUpperCase();
                  const filteredHotels = hotels.filter((h: any) => {
                    const tokens = (dayLocs[dIdx]?.length ? dayLocs[dIdx] : (form.destination_name || "").split(/\s*[-–,]\s*/))
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    if (tokens.length === 0) return true;
                    return tokens.some((t) => (h.destination_name || "").toLowerCase().includes(t) || ((h as any).city || "").toLowerCase().includes(t));
                  });
                  const syncHotelToForm = (nextMeta: typeof meta) => {
                    setDayHotelMeta((prev) => ({ ...prev, [dIdx]: nextMeta }));
                    if (nextMeta.hotelName) {
                      updateDay(dIdx, {
                        hotel_checkin: `Check-in: ${nextMeta.hotelName}`,
                        night_stay: nextMeta.hotelName,
                      });
                    }
                    const nextHotels = [...(form.hotels || [])];
                    const roomsSum = nextMeta.sharings.reduce((s, r) => s + Math.max(1, Number(r.rooms || 1)), 0);
                    nextHotels[dIdx] = {
                      ...(nextHotels[dIdx] || {}),
                      hotel: nextMeta.hotelId,
                      hotel_name: nextMeta.hotelName,
                      destination_name: dayLocs[dIdx]?.[0] || form.destination_name || "",
                      room_category: nextMeta.category,
                      sharing_basis: nextMeta.sharings[0]?.basis || "2 Bed Sharing",
                      number_of_rooms: roomsSum,
                      number_of_nights: nextMeta.nights,
                      meal_plan: nextMeta.mealPlan,
                      sort_order: dIdx,
                    } as any;
                    setForm((prev) => ({ ...prev, hotels: nextHotels }));
                  };
                  return (
                    <div className="col-12 mt-2">
                      <div className="rounded border bg-white overflow-hidden" style={{ borderLeft: "4px solid #059669" }}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setHotelSectionOpen((prev) => ({ ...prev, [dIdx]: !isHotelOpen }))}
                          className="d-flex justify-content-between align-items-center px-3 py-2"
                          style={{ cursor: "pointer", background: "#ECFDF5" }}
                        >
                          <div className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: "0.78rem", color: "#064E3B", letterSpacing: "0.3px" }}>
                            <i className={`bi ${isHotelOpen ? "bi-chevron-up" : "bi-chevron-right"} text-success`} />
                            HOTEL &amp; STAY ({locLabel})
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            {meta.hotelName && (
                              <span className="small fw-semibold" style={{ color: "#065F46" }}>{meta.hotelName}</span>
                            )}
                            <span className="badge rounded-pill px-3 py-1 text-white fw-bold" style={{ background: "#059669", fontSize: "0.75rem" }}>
                              One Day Cost: {formatINR(oneDayCost)}
                            </span>
                          </div>
                        </div>
                        {isHotelOpen && (
                          <div className="p-3 border-top">
                            <div className="row g-2 mb-3">
                              <div className="col-md-6">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>HOTEL / HOSTEL NAME ({locLabel})</label>
                                <select
                                  className="form-select form-select-sm"
                                  value={meta.hotelId ? String(meta.hotelId) : ""}
                                  onChange={(e) => {
                                    const h: any = hotels.find((x: any) => String(x.id) === e.target.value);
                                    if (!h) return;
                                    const rt = h.room_types?.[0];
                                    const rate = Number(meta.season === "off_season" ? (rt?.off_season_price ?? rt?.price ?? 0) : (rt?.season_price ?? rt?.price ?? 0));
                                    syncHotelToForm({
                                      ...meta,
                                      hotelId: h.id,
                                      hotelName: h.name,
                                      category: h.star_rating || meta.category,
                                      mealPlan: rt?.meal_plan || meta.mealPlan,
                                      rate,
                                    });
                                  }}
                                >
                                  <option value="">Select Hotel...</option>
                                  {(filteredHotels.length > 0 ? filteredHotels : hotels).map((h: any) => (
                                    <option key={h.id} value={String(h.id)}>{h.name}{h.star_rating ? ` (${h.star_rating})` : ""}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-6">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>HOTEL CATEGORY</label>
                                <select
                                  className="form-select form-select-sm"
                                  value={meta.category}
                                  onChange={(e) => syncHotelToForm({ ...meta, category: e.target.value })}
                                >
                                  {["2 Star", "3 Star", "4 Star", "5 Star", "Heritage", "Houseboat", "Camp / Tent"].map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-4">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>MEALS INCLUDED</label>
                                <select
                                  className="form-select form-select-sm"
                                  value={meta.mealPlan}
                                  onChange={(e) => syncHotelToForm({ ...meta, mealPlan: e.target.value })}
                                >
                                  {["EP (Room Only)", "CP (Breakfast)", "MAP (Breakfast & Dinner)", "AP (All Meals)"].map((m) => (
                                    <option key={m} value={m}>{m}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-4">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>NIGHTS</label>
                                <input
                                  type="number"
                                  min={1}
                                  className="form-control form-control-sm"
                                  value={meta.nights}
                                  onChange={(e) => syncHotelToForm({ ...meta, nights: Math.max(1, Number(e.target.value || 1)) })}
                                />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>ONE DAY ROOM RATE (₹)</label>
                                <input
                                  type="number"
                                  min={0}
                                  className="form-control form-control-sm"
                                  value={meta.rate}
                                  onChange={(e) => syncHotelToForm({ ...meta, rate: Number(e.target.value || 0) })}
                                />
                              </div>
                            </div>

                            <div className="p-2 rounded border bg-light">
                              <div className="d-flex justify-content-between align-items-center mb-2">
                                <span className="fw-bold text-navy" style={{ fontSize: "0.72rem" }}>BED SHARING &amp; ROOMS</span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary py-0 px-2"
                                  style={{ fontSize: "0.73rem" }}
                                  onClick={() => syncHotelToForm({ ...meta, sharings: [...meta.sharings, { basis: "2 Bed Sharing", rooms: 1, rate: meta.rate || 0 }] })}
                                >
                                  + Add Room Sharing
                                </button>
                              </div>
                              {meta.sharings.map((sh, sIdx) => (
                                <div key={sIdx} className="row g-2 align-items-end mb-2">
                                  <div className="col-md-5">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>
                                      {meta.sharings.length > 1 ? `BED SHARING #${sIdx + 1}` : "BED SHARING"}
                                    </label>
                                    <select
                                      className="form-select form-select-sm"
                                      value={sh.basis}
                                      onChange={(e) => {
                                        const nextS = [...meta.sharings];
                                        nextS[sIdx] = { ...nextS[sIdx], basis: e.target.value };
                                        syncHotelToForm({ ...meta, sharings: nextS });
                                      }}
                                    >
                                      {["Single", "2 Bed Sharing", "3 Bed Sharing", "3 Bed Sharing (2 + 1 Bed)", "4 Bed Sharing"].map((b) => (
                                        <option key={b} value={b}>{b}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>RATE (₹)</label>
                                    <input
                                      type="number"
                                      min={0}
                                      className="form-control form-control-sm"
                                      value={sh.rate ?? meta.rate ?? 0}
                                      onChange={(e) => {
                                        const nextS = [...meta.sharings];
                                        nextS[sIdx] = { ...nextS[sIdx], rate: Number(e.target.value || 0) };
                                        syncHotelToForm({ ...meta, sharings: nextS });
                                      }}
                                    />
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>ROOMS</label>
                                    <input
                                      type="number"
                                      min={1}
                                      className="form-control form-control-sm"
                                      value={sh.rooms}
                                      onChange={(e) => {
                                        const nextS = [...meta.sharings];
                                        nextS[sIdx] = { ...nextS[sIdx], rooms: Math.max(1, Number(e.target.value || 1)) };
                                        syncHotelToForm({ ...meta, sharings: nextS });
                                      }}
                                    />
                                  </div>
                                  {meta.sharings.length > 1 && (
                                    <div className="col-md-1">
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger w-100"
                                        onClick={() => syncHotelToForm({ ...meta, sharings: meta.sharings.filter((_, i) => i !== sIdx) })}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* TRIP TRANSPORT & COSTING Collapsible Card */}
                {false && !(day.day_number === 0 || day.title === "Return Transit") && (() => {
                  const isTransOpen = !!transportSectionOpen[dIdx];
                  const firstV: any = form.vehicles?.[0];
                  const masterFirstV: any = vehicles.find((x: any) => x.id === firstV?.vehicle || x.name === firstV?.vehicle_name);
                  const tMeta = dayTransportMeta[dIdx] || {
                    mode: (firstV?.vehicle_type === "Train" ? "Train" : firstV?.vehicle_type === "Flight" ? "Flight" : "Road Vehicle") as "Road Vehicle" | "Train" | "Flight",
                    vehicleId: firstV?.vehicle || masterFirstV?.id || null,
                    vehicleName: firstV?.vehicle_name || masterFirstV?.name || "",
                    dayCost: Number(masterFirstV?.day_rent || masterFirstV?.base_price || 0),
                    note: firstV?.vehicle_name || masterFirstV?.name || "",
                  };
                  const tMode = tMeta.mode || "Road Vehicle";
                  const totalDaysCount = Math.max(1, Number(form.number_of_days || form.days.length || 1));
                  const tripTransportTotal = tMode === "Road Vehicle" ? Number(tMeta.dayCost || 0) * totalDaysCount : Number(tMeta.dayCost || 0);
                  return (
                    <div className="col-12 mt-2">
                      <div className="rounded border bg-white overflow-hidden" style={{ borderLeft: "4px solid #D97706" }}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setTransportSectionOpen((prev) => ({ ...prev, [dIdx]: !isTransOpen }))}
                          className="d-flex justify-content-between align-items-center px-3 py-2"
                          style={{ cursor: "pointer", background: "#FFFBEB" }}
                        >
                          <div className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: "0.78rem", color: "#78350F", letterSpacing: "0.3px" }}>
                            <i className={`bi ${isTransOpen ? "bi-chevron-up" : "bi-chevron-right"}`} style={{ color: "#D97706" }} />
                            TRIP TRANSPORT &amp; COSTING
                          </div>
                          {tMeta.vehicleName && (
                            <span className="badge rounded-pill bg-white border px-3 py-1 fw-semibold" style={{ color: "#92400E", borderColor: "#FDE68A", fontSize: "0.74rem" }}>
                              {tMeta.vehicleName} &middot; {formatINR(tMeta.dayCost)}/day
                            </span>
                          )}
                        </div>
                        {isTransOpen && (
                          <div className="p-3 border-top">
                            <div className="row g-2 mb-3">
                              <div className="col-md-3">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>TRANSPORT MODE</label>
                                <select
                                  className="form-select form-select-sm"
                                  value={tMode}
                                  onChange={(e) => setDayTransportMeta((prev) => ({
                                    ...prev,
                                    [dIdx]: { ...tMeta, mode: e.target.value as any, vehicleName: e.target.value === "Road Vehicle" ? tMeta.vehicleName : "" },
                                  }))}
                                >
                                  <option value="Road Vehicle">Road Vehicle</option>
                                  <option value="Train">Train</option>
                                  <option value="Flight">Flight</option>
                                </select>
                              </div>
                              <div className="col-md-3">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>
                                  {tMode === "Train" ? "TRAIN NAME & NO." : tMode === "Flight" ? "AIRLINE / FLIGHT NO." : "VEHICLE"}
                                </label>
                                {tMode === "Road Vehicle" ? (
                                  <select
                                    className="form-select form-select-sm"
                                    value={tMeta.vehicleId ? String(tMeta.vehicleId) : ""}
                                    onChange={(e) => {
                                      const mv: any = vehicles.find((x: any) => String(x.id) === e.target.value);
                                      if (!mv) return;
                                      setDayTransportMeta((prev) => ({
                                        ...prev,
                                        [dIdx]: {
                                          ...tMeta,
                                          mode: "Road Vehicle",
                                          vehicleId: mv.id,
                                          vehicleName: mv.name,
                                          dayCost: Number(mv.day_rent || mv.base_price || 0),
                                          note: mv.name,
                                        },
                                      }));
                                    }}
                                  >
                                    <option value="">Select Vehicle...</option>
                                    {vehicles.map((v: any) => (
                                      <option key={v.id} value={String(v.id)}>{v.name}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    className="form-control form-control-sm"
                                    placeholder={tMode === "Train" ? "e.g. Cheran Express 12674" : "e.g. IndiGo 6E-512"}
                                    value={tMeta.vehicleName}
                                    onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, vehicleName: e.target.value } }))}
                                  />
                                )}
                              </div>
                              <div className="col-md-3">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>
                                  {tMode === "Road Vehicle" ? "ONE DAY TRANSPORT COST (₹)" : "PRICE (₹)"}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  className="form-control form-control-sm"
                                  value={tMeta.dayCost}
                                  onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, dayCost: Number(e.target.value || 0) } }))}
                                />
                              </div>
                              <div className="col-md-3">
                                <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>
                                  {tMode === "Train" ? "BOARDING STATION" : tMode === "Flight" ? "DEPARTURE AIRPORT" : "TRANSPORT NOTE"}
                                </label>
                                {tMode === "Train" || tMode === "Flight" ? (
                                  <input
                                    className="form-control form-control-sm"
                                    placeholder={tMode === "Flight" ? "e.g. Coimbatore" : "e.g. Coimbatore"}
                                    value={tMeta.boarding ?? (form.starting_location || "")}
                                    onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, boarding: e.target.value } }))}
                                  />
                                ) : (
                                  <input
                                    className="form-control form-control-sm"
                                    value={tMeta.note}
                                    onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, note: e.target.value } }))}
                                  />
                                )}
                              </div>
                            </div>
                            {(tMode === "Train" || tMode === "Flight") && (
                              <div className="mb-3">
                                <div className="row g-2 mb-2">
                                  <div className={tMode === "Flight" ? "col-md-3" : "col-md-6"}>
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>
                                      {tMode === "Flight" ? "ARRIVAL AIRPORT" : "DESTINATION STATION"}
                                    </label>
                                    <input
                                      className="form-control form-control-sm"
                                      placeholder={tMode === "Flight" ? "e.g. Cochin" : "e.g. Ernakulam"}
                                      value={tMeta.destination ?? (form.destination_name || "")}
                                      onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, destination: e.target.value } }))}
                                    />
                                  </div>
                                  {tMode === "Flight" && (
                                    <div className="col-md-3">
                                      <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>CABIN CLASS, TIMING &amp; BAGGAGE</label>
                                      <input
                                        className="form-control form-control-sm"
                                        placeholder="e.g. Economy"
                                        value={tMeta.note}
                                        onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, note: e.target.value } }))}
                                      />
                                    </div>
                                  )}
                                  <div className="col-md-3">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>DEP TIME</label>
                                    <input
                                      className="form-control form-control-sm"
                                      placeholder={tMode === "Flight" ? "08:45" : "06:20"}
                                      value={tMeta.depTime || ""}
                                      onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, depTime: e.target.value } }))}
                                    />
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>ARR TIME</label>
                                    <input
                                      className="form-control form-control-sm"
                                      placeholder={tMode === "Flight" ? "11:50" : "13:50"}
                                      value={tMeta.arrTime || ""}
                                      onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, arrTime: e.target.value } }))}
                                    />
                                  </div>
                                </div>
                                {tMode === "Flight" && (
                                  <div className="mb-2">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>BAGGAGE INFO &amp; FLIGHT RATE NOTE</label>
                                    <textarea
                                      rows={2}
                                      className="form-control form-control-sm"
                                      value={tMeta.baggageNote ?? "Baggage Information: 15 Kg Check in (1 Piece) & 07 Kg Hand Baggage\nNote: Flight Rate as on Today Date, It may vary at the time of booking"}
                                      onChange={(e) => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, baggageNote: e.target.value } }))}
                                    />
                                  </div>
                                )}
                                <div className="p-2 rounded border bg-light">
                                  <div className="d-flex justify-content-between align-items-center mb-2">
                                    <span className="fw-bold text-navy" style={{ fontSize: "0.72rem" }}>Schedule Legs (Onward / Return)</span>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-primary py-0 px-2"
                                      style={{ fontSize: "0.72rem" }}
                                      onClick={() => setDayTransportMeta((prev) => ({
                                        ...prev,
                                        [dIdx]: { ...tMeta, legs: [...(tMeta.legs || [{ direction: "Onward", route: "" }]), { direction: "Return", route: "" }] },
                                      }))}
                                    >
                                      + Add Leg
                                    </button>
                                  </div>
                                  {(tMeta.legs || [{ direction: "Onward", route: "" }]).map((lg, lIdx, arr) => (
                                    <div key={lIdx} className="row g-2 align-items-center mb-1">
                                      <div className="col-md-3">
                                        <select
                                          className="form-select form-select-sm"
                                          value={lg.direction}
                                          onChange={(e) => {
                                            const nextL = [...arr];
                                            nextL[lIdx] = { ...nextL[lIdx], direction: e.target.value };
                                            setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, legs: nextL } }));
                                          }}
                                        >
                                          <option value="Onward">Onward</option>
                                          <option value="Return">Return</option>
                                        </select>
                                      </div>
                                      <div className="col-md-8">
                                        <input
                                          className="form-control form-control-sm"
                                          placeholder="e.g. Coimbatore - Chennai"
                                          value={lg.route}
                                          onChange={(e) => {
                                            const nextL = [...arr];
                                            nextL[lIdx] = { ...nextL[lIdx], route: e.target.value };
                                            setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, legs: nextL } }));
                                          }}
                                        />
                                      </div>
                                      <div className="col-md-1">
                                        <button
                                          type="button"
                                          className="btn btn-sm btn-outline-danger w-100"
                                          onClick={() => setDayTransportMeta((prev) => ({ ...prev, [dIdx]: { ...tMeta, legs: arr.filter((_, i) => i !== lIdx) } }))}
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 rounded border" style={{ background: "#FFFBEB", borderColor: "#FDE68A" }}>
                              <span className="fw-bold" style={{ color: "#92400E", fontSize: "0.85rem" }}>
                                Day transport total: {formatINR(tripTransportTotal)}
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{ background: "#D97706" }}
                                onClick={() => {
                                  const mv: any = vehicles.find((x: any) => x.id === tMeta.vehicleId);
                                  const nextV = [...(form.vehicles || [])];
                                  nextV[0] = {
                                    ...(nextV[0] || {}),
                                    vehicle: tMode === "Road Vehicle" ? tMeta.vehicleId : null,
                                    vehicle_type: tMode === "Train" ? "Train" : tMode === "Flight" ? "Flight" : (mv?.vehicle_type || nextV[0]?.vehicle_type || "Car"),
                                    vehicle_name: tMeta.vehicleName,
                                    seating_capacity: mv?.seating_capacity || nextV[0]?.seating_capacity || 4,
                                    pickup_location: nextV[0]?.pickup_location || form.starting_location || "",
                                    drop_location: nextV[0]?.drop_location || form.starting_location || "",
                                    transportation_details: tMeta.note,
                                    transport_price: String(tripTransportTotal),
                                  } as any;
                                  setForm((prev) => ({ ...prev, vehicles: nextV }));
                                }}
                              >
                                Apply transport total to quote
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* ACTIVITIES Collapsible Card */}
                {false && !(day.day_number === 0 || day.title === "Return Transit") && (() => {
                  const isActOpen = actSectionOpen[dIdx] ?? true;
                  const acts = dayActivities[dIdx] || [];
                  const adultsCount = Math.max(0, Number(form.adults || 0));
                  const childrenCount = Math.max(0, Number(form.children || 0));
                  const dayActTotal = acts.reduce(
                    (s, a) => s + Number(a.adultPrice || 0) * adultsCount + Number(a.childPrice || 0) * childrenCount,
                    0
                  );
                  const updateDayActs = (nextActs: typeof acts) => {
                    const nextMap = { ...dayActivities, [dIdx]: nextActs };
                    setDayActivities(nextMap);
                    const allActTotal = Object.values(nextMap).reduce(
                      (sum, list) =>
                        sum +
                        list.reduce(
                          (s, a) => s + Number(a.adultPrice || 0) * adultsCount + Number(a.childPrice || 0) * childrenCount,
                          0
                        ),
                      0
                    );
                    setForm((prev) => ({
                      ...prev,
                      cost: { ...prev.cost, additional_activities_cost: String(allActTotal) },
                    }));
                  };
                  return (
                    <div className="col-12 mt-2">
                      <div className="rounded border bg-white overflow-hidden" style={{ borderLeft: "4px solid #7C3AED" }}>
                        <div className="d-flex justify-content-between align-items-center px-3 py-2 bg-light">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setActSectionOpen((prev) => ({ ...prev, [dIdx]: !isActOpen }))}
                            className="d-flex align-items-center gap-2 fw-bold text-navy"
                            style={{ cursor: "pointer", fontSize: "0.78rem", letterSpacing: "0.3px" }}
                          >
                            ACTIVITIES
                            <span className="badge rounded-pill bg-primary-subtle text-primary" style={{ fontSize: "0.7rem" }}>{acts.length}</span>
                            <i className={`bi ${isActOpen ? "bi-chevron-up" : "bi-chevron-down"} text-primary`} />
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm text-white fw-semibold"
                            style={{ background: "#7C3AED", fontSize: "0.75rem" }}
                            onClick={() => {
                              setActSectionOpen((prev) => ({ ...prev, [dIdx]: true }));
                              updateDayActs([...acts, { name: "", adultPrice: 0, childPrice: 0 }]);
                            }}
                          >
                            + Add Activity
                          </button>
                        </div>
                        {isActOpen && acts.length > 0 && (
                          <div className="p-3 border-top">
                            {acts.map((act, aIdx) => {
                              const adultSub = Number(act.adultPrice || 0) * adultsCount;
                              const childSub = Number(act.childPrice || 0) * childrenCount;
                              if (day.day_number === 0) return null;
                    return (
                                <div key={aIdx} className="row g-2 align-items-end p-2 rounded border mb-2 bg-white">
                                  <div className="col-md-5">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>ACTIVITY NAME</label>
                                    <input
                                      className="form-control form-control-sm"
                                      placeholder="e.g. Scuba Diving / Water Sports"
                                      value={act.name}
                                      onChange={(e) => {
                                        const next = [...acts];
                                        next[aIdx] = { ...next[aIdx], name: e.target.value };
                                        updateDayActs(next);
                                      }}
                                    />
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>
                                      {(form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College"))
                                        ? "STUDENT PRICE (INR)"
                                        : form.travel_type?.startsWith("Corporate")
                                        ? "EMPLOYEE PRICE (INR)"
                                        : form.travel_type === "Friends"
                                        ? "FRIEND PRICE (INR)"
                                        : "ADULT PRICE (INR)"}
                                    </label>
                                    <div className="input-group input-group-sm">
                                      <input
                                        type="number"
                                        min={0}
                                        className="form-control"
                                        value={act.adultPrice}
                                        onChange={(e) => {
                                          const next = [...acts];
                                          next[aIdx] = { ...next[aIdx], adultPrice: Number(e.target.value || 0) };
                                          updateDayActs(next);
                                        }}
                                      />
                                      <span className="input-group-text">× {adultsCount}</span>
                                      <span className="input-group-text fw-bold">= {adultSub.toLocaleString("en-IN")}</span>
                                    </div>
                                  </div>
                                  {((form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College")) || form.travel_type?.startsWith("Family")) && (
                                    <div className="col-md-3">
                                      <label className="form-label fw-bold text-secondary mb-1" style={{ fontSize: "0.68rem" }}>
                                        {(form.travel_type?.startsWith("School") || form.travel_type?.startsWith("College")) ? "TEACHER PRICE (INR)" : "CHILDREN PRICE (INR)"}
                                      </label>
                                      <div className="input-group input-group-sm">
                                        <input
                                          type="number"
                                          min={0}
                                          className="form-control"
                                          value={act.childPrice}
                                          onChange={(e) => {
                                            const next = [...acts];
                                            next[aIdx] = { ...next[aIdx], childPrice: Number(e.target.value || 0) };
                                            updateDayActs(next);
                                          }}
                                        />
                                        <span className="input-group-text">× {childrenCount}</span>
                                        <span className="input-group-text fw-bold">= {childSub.toLocaleString("en-IN")}</span>
                                      </div>
                                    </div>
                                  )}
                                  <div className="col-md-1">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger w-100"
                                      onClick={() => updateDayActs(acts.filter((_, i) => i !== aIdx))}
                                    >
                                      ×
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            <div className="d-flex flex-wrap justify-content-between align-items-center px-3 py-2 rounded border" style={{ background: "#F5F3FF", borderColor: "#DDD6FE" }}>
                              <span className="small fw-semibold text-navy">
                                Calculated for {form.cost?.passengers_summary || `${adultsCount} Pax`}
                              </span>
                              <span className="small fw-bold" style={{ color: "#6D28D9" }}>
                                Day Activities Total: INR {dayActTotal.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className={day.title === "Return Transit" ? "d-none" : "col-12"}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <label className="form-label small fw-medium mb-0">Day Schedule / Bullet Points</label>
                    <div className="d-flex flex-wrap gap-1 align-items-center">
                      {scheduleChips.map((chip, cIdx) => (
                        <div key={chip.label + cIdx} className="d-inline-flex align-items-center">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary py-0 px-2"
                            style={{ fontSize: "0.73rem" }}
                            onClick={() => {
                              const cur = day.activities_summary || "";
                              pushDayUndo(dIdx, cur);
                              const dayDest = (day.title || "").trim();
                              const isGenericTitle = !dayDest || /^Day\s*\d+$/i.test(dayDest) || /^Departure$/i.test(dayDest);
                              const resolvedChipText =
                                !isGenericTitle && chip.text.includes("Arrival at Destination")
                                  ? chip.text.replace("Arrival at Destination", `Arrival at ${dayDest}`)
                                  : chip.text;
                              const pos = cursorPosRef.current[dIdx];
                              const isParagraph = (dayPlanFormat[dIdx] ?? "keypoints") === "paragraph";
                              if (pos && pos.start <= cur.length) {
                                const before = cur.slice(0, pos.start);
                                const after = cur.slice(pos.end);
                                const lineStart = before.lastIndexOf("\n") + 1;
                                const currentLinePrefix = before.slice(lineStart);
                                let insertText = isParagraph ? resolvedChipText.replace(/^[•>]\s*/, "") : resolvedChipText;
                                if (!isParagraph && /^[•>]\s*$/.test(currentLinePrefix)) {
                                  insertText = resolvedChipText.replace(/^[•>]\s*/, "");
                                } else if (!isParagraph && before.length > 0 && !before.endsWith("\n")) {
                                  insertText = `\n${insertText}`;
                                } else if (isParagraph && before.length > 0 && !/[.!?\s]$/.test(before)) {
                                  insertText = `. ${insertText}`;
                                } else if (isParagraph && before.length > 0 && !/\s$/.test(before)) {
                                  insertText = ` ${insertText}`;
                                }
                                const nextVal = before + insertText + after;
                                updateDay(dIdx, { activities_summary: nextVal });
                                cursorPosRef.current[dIdx] = { start: before.length + insertText.length, end: before.length + insertText.length };
                              } else if (isParagraph) {
                                const cleanText = resolvedChipText.replace(/^[•>]\s*/, "");
                                const trimmed = cur.trimEnd();
                                const next = trimmed
                                  ? /[.!?\s]$/.test(trimmed)
                                    ? `${trimmed} ${cleanText}`
                                    : `${trimmed}. ${cleanText}`
                                  : cleanText;
                                updateDay(dIdx, { activities_summary: next });
                              } else {
                                const trimmed = cur.trimEnd();
                                updateDay(dIdx, { activities_summary: trimmed ? `${trimmed}\n${resolvedChipText}` : resolvedChipText });
                              }
                            }}
                          >
                            {chip.label}
                          </button>
                          {canOverridePrice && (
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 ms-1 text-muted"
                              style={{ fontSize: "0.7rem" }}
                              title="Edit chip"
                              onClick={() => {
                                setEditingChipIdx(cIdx);
                                setChipLabel(chip.label);
                                setChipText(chip.text);
                                setShowChipModal(true);
                              }}
                            >
                              <i className="bi bi-pencil" />
                            </button>
                          )}
                        </div>
                      ))}
                      {canOverridePrice && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success py-0 px-2"
                          style={{ fontSize: "0.73rem" }}
                          onClick={() => {
                            setEditingChipIdx(null);
                            setChipLabel("+ ");
                            setChipText("> ");
                            setShowChipModal(true);
                          }}
                        >
                          <i className="bi bi-plus-lg" />
                        </button>
                      )}
                    </div>
                    <div className="d-flex gap-2">
                      {showTimingMode && (
                        <button
                          type="button"
                          className="btn btn-xs btn-outline-primary"
                          onClick={() => {
                            const current = day.activities_summary || "";
                            updateDay(dIdx, { activities_summary: current ? `${current}\n` : "" });
                          }}
                        >
                          + Add Line
                        </button>
                      )}
                    </div>
                  </div>
                  {!showTimingMode ? (
                    <textarea
                      rows={10}
                      className="form-control form-control-sm"
                      onClick={(e) => { cursorPosRef.current[dIdx] = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }; }}
                      onKeyUp={(e) => { cursorPosRef.current[dIdx] = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }; }}
                      onSelect={(e) => { cursorPosRef.current[dIdx] = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }; }}
                      placeholder={"e.g.\nMorning arrival, hotel check-in, and fresh-up followed by Breakfast.\nSightseeing covering Pine Forest and Green Meadows."}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
                          const stack = dayUndoStackRef.current[dIdx];
                          if (stack && stack.length > 0) {
                            e.preventDefault();
                            const prevVal = stack.pop()!;
                            updateDay(dIdx, { activities_summary: prevVal });
                            return;
                          }
                        }
                        if (e.key === "Enter" && (dayPlanFormat[dIdx] ?? "keypoints") === "keypoints") {
                          e.preventDefault();
                          const el = e.currentTarget;
                          const start = el.selectionStart;
                          const end = el.selectionEnd;
                          const val = day.activities_summary || "";
                          pushDayUndo(dIdx, val);
                          const next = val.slice(0, start) + "\n> " + val.slice(end);
                          updateDay(dIdx, { activities_summary: next });
                          requestAnimationFrame(() => {
                            el.selectionStart = el.selectionEnd = start + 3;
                          });
                        }
                      }}
                      value={day.activities_summary || ""}
                      onChange={(e) => updateDay(dIdx, { activities_summary: e.target.value })}
                    />
                  ) : (
                  <div className="d-flex flex-column gap-2">
                    {(day.activities_summary ? day.activities_summary.split("\n") : [""]).map((line, lIdx, arr) => {
                      const pipeIdx = line.indexOf("|");
                      const timeVal = pipeIdx !== -1 ? line.slice(0, pipeIdx).trim() : "";
                      const textVal = pipeIdx !== -1 ? line.slice(pipeIdx + 1).trimStart() : line;
                      const updateLine = (newTime: string, newText: string) => {
                        const nextArr = [...arr];
                        nextArr[lIdx] = newTime.trim() ? `${newTime.trim()} | ${newText}` : newText;
                        updateDay(dIdx, { activities_summary: nextArr.join("\n") });
                      };
                      if (day.day_number === 0) return null;
                    return (
                        <div key={lIdx} className="row g-2 align-items-center">
                          <div className="col-md-2">
                            <input
                              className="form-control form-control-sm"
                              placeholder="08:45 am"
                              value={timeVal}
                              onChange={(e) => updateLine(e.target.value, textVal)}
                            />
                          </div>
                          <div className="col-md-9">
                            <input
                              className="form-control form-control-sm"
                              placeholder="e.g. Departure from Coimbatore to Delhi by Flight"
                              value={textVal}
                              onChange={(e) => updateLine(timeVal, e.target.value)}
                            />
                          </div>
                          <div className="col-md-1 text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              title="Remove line"
                              onClick={() => {
                                const nextArr = arr.filter((_, i) => i !== lIdx);
                                updateDay(dIdx, { activities_summary: nextArr.join("\n") });
                              }}
                            >
                              &times;
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
                  <div className="d-none">
                  <label className="form-label small mb-1 d-block">Meals Included</label>
                  <div className="d-flex flex-wrap gap-3 pt-1">
                    {[
                      { key: "breakfast_details", label: "Breakfast", val: "Breakfast" },
                      { key: "lunch_details", label: "Lunch", val: "Lunch" },
                      { key: "dinner_details", label: "Dinner", val: "Dinner" },
                    ].map((m) => {
                      const checked = Boolean((day as any)[m.key]);
                      if (day.day_number === 0) return null;
                    return (
                        <div key={m.key} className="form-check form-check-inline mb-0">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={`meal-${dIdx}-${m.key}`}
                            checked={checked}
                            onChange={(e) =>
                              updateDay(dIdx, { [m.key]: e.target.checked ? m.val : "" } as any)
                            }
                          />
                          <label className="form-check-label small" htmlFor={`meal-${dIdx}-${m.key}`}>
                            {m.label}
                          </label>
                        </div>
                      );
                    })}
                    <div className="form-check form-check-inline mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`meal-${dIdx}-none`}
                        checked={!day.breakfast_details && !day.lunch_details && !day.dinner_details}
                        onChange={(e) => {
                          if (e.target.checked) {
                            updateDay(dIdx, {
                              breakfast_details: "",
                              lunch_details: "",
                              dinner_details: "",
                            });
                          }
                        }}
                      />
                      <label className="form-check-label small text-muted" htmlFor={`meal-${dIdx}-none`}>
                        Without Food
                      </label>
                    </div>
                  </div>
                  </div>
                </div>
                <div className="d-none">
                  <label className="form-label small mb-1">Night Stay</label>
                  <input className="form-control form-control-sm" value={day.night_stay} onChange={(e) => updateDay(dIdx, { night_stay: e.target.value })} />
                </div>
                <div className="d-none">
                  <label className="form-label small mb-2 d-block">Night Stay Hotel (Master or Custom)</label>
                  <div className="d-flex flex-wrap gap-2 align-items-center">
                    <CustomSelect
                      style={{ minWidth: 120 }}
                      value={hotelStarFilter}
                      placeholder="All Stars"
                      options={[
                        { value: "", label: "All Stars" },
                        ...["2 Star", "3 Star", "4 Star", "5 Star", "Heritage", "Houseboat", "Camp / Tent"].map((s) => ({ value: s, label: s })),
                      ]}
                      onChange={(val) => setHotelStarFilter(String(val))}
                    />
                    <CustomSelect
                      style={{ minWidth: 140 }}
                      value={hotelSeasonMode}
                      options={[
                        { value: "season", label: "Season Rate" },
                        { value: "off_season", label: "Non-Season Rate" },
                      ]}
                      onChange={(val) => setHotelSeasonMode(val as "season" | "off_season")}
                    />
                    <CustomSelect
                      style={{ minWidth: 210, maxWidth: "100%", flex: "1 1 210px" }}
                      value=""
                      placeholder="Pick Master Hotel"
                      options={[
                        { value: "", label: "Pick Master Hotel" },
                        ...hotels
                          .filter((h: any) => !hotelStarFilter || (h.room_types || []).some((rt: any) => rt.star_rating === hotelStarFilter))
                          .map((h: any) => {
                            const rt = h.room_types?.[0];
                            const rate = hotelSeasonMode === "off_season" ? (rt?.off_season_price ?? rt?.price ?? 0) : (rt?.season_price ?? rt?.price ?? 0);
                            return {
                              value: String(h.id),
                              label: `${h.name}${rt?.star_rating ? ` [${rt.star_rating}]` : ""} — ₹${Number(rate).toLocaleString("en-IN")} (${h.city || h.destination_name})`,
                            };
                          }),
                      ]}
                      onChange={(val) => {
                        const h = hotels.find((x) => x.id === Number(val));
                        if (!h) return;
                        const rt = h.room_types?.[0];
                        updateDay(dIdx, {
                          hotel_checkin: `Check in ${h.name}`,
                          night_stay: `Night Stay at ${h.name}`,
                        });
                        setForm((prev) => {
                          const exists = prev.hotels.some((fh) => fh.hotel === h.id);
                          if (exists) return prev;
                          return {
                            ...prev,
                            hotels: [
                              ...prev.hotels,
                              {
                                hotel: h.id,
                                hotel_name: h.name,
                                destination_name: h.destination_name,
                                room_category: rt?.room_category || "Deluxe",
                                sharing_basis: rt?.sharing_type || "2 Sharing Basis",
                                number_of_rooms: 1,
                                number_of_nights: 1,
                                check_in_date: prev.start_date,
                                check_out_date: prev.end_date,
                                meal_plan: rt?.meal_plan || "Breakfast only",
                                facilities: h.facilities || [],
                                description: h.description || "",
                                images: (h.images || []).map((i) => i.image),
                                additional_details: "",
                                sort_order: prev.hotels.length,
                              },
                            ],
                          };
                        });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary text-nowrap"
                      onClick={() => {
                        setCustomHotelDay(customHotelDay === dIdx ? null : dIdx);
                        setCustomHotelForm({
                          hotel_name: "",
                          destination_name: "",
                          room_category: "Deluxe",
                          sharing_basis: "2 Sharing Basis",
                          meal_plan: "Breakfast only",
                          or_similar: false,
                        });
                      }}
                    >
                      + Custom Hotel
                    </button>
                    <div className="form-check form-check-inline mb-0 ms-1">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`similar-${dIdx}`}
                        checked={day.night_stay.includes("/ Similar")}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const stripSimilar = (s: string) => s.replace(/\s*\/\s*Similar/gi, "").trim();
                          const baseStay = stripSimilar(day.night_stay);
                          const baseCheckin = stripSimilar(day.hotel_checkin);
                          updateDay(dIdx, {
                            night_stay: baseStay ? (checked ? `${baseStay} / Similar` : baseStay) : "",
                            hotel_checkin: baseCheckin ? (checked ? `${baseCheckin} / Similar` : baseCheckin) : "",
                          });
                          setForm((prev) => ({
                            ...prev,
                            hotels: prev.hotels.map((fh) => {
                              const clean = stripSimilar(fh.hotel_name);
                              if (baseStay.includes(clean)) {
                                return { ...fh, hotel_name: checked ? `${clean} / Similar` : clean };
                              }
                              return fh;
                            }),
                          }));
                        }}
                      />
                      <label className="form-check-label small" htmlFor={`similar-${dIdx}`}>
                        / Similar
                      </label>
                    </div>
                  </div>

                  {customHotelDay === dIdx && (
                    <div className="border rounded p-3 mt-3 bg-light">
                      <div className="row g-3 align-items-end">
                        <div className="col-md-5">
                          <label className="form-label small mb-1">Custom Hotel Name *</label>
                          <input
                            className="form-control form-control-sm"
                            placeholder="e.g. Green Valley Resort"
                            value={customHotelForm.hotel_name}
                            onChange={(e) => setCustomHotelForm({ ...customHotelForm, hotel_name: e.target.value })}
                          />
                        </div>
                        <div className="col-md-5">
                          <label className="form-label small mb-1">City / Place</label>
                          <input
                            className="form-control form-control-sm"
                            placeholder="e.g. Kochi / Munnar"
                            value={customHotelForm.destination_name}
                            onChange={(e) => setCustomHotelForm({ ...customHotelForm, destination_name: e.target.value })}
                          />
                        </div>
                        <div className="col-md-2">
                          <button
                            type="button"
                            className="btn btn-navy btn-sm w-100"
                            onClick={() => {
                              const rawName = customHotelForm.hotel_name.trim();
                              if (!rawName) return;
                              const finalName = customHotelForm.or_similar ? `${rawName} / Similar` : rawName;
                              updateDay(dIdx, {
                                hotel_checkin: `Check in ${finalName}`,
                                night_stay: `Night Stay at ${finalName}`,
                              });
                              setForm((prev) => ({
                                ...prev,
                                hotels: [
                                  ...prev.hotels,
                                  {
                                    hotel: null,
                                    hotel_name: finalName,
                                    destination_name: prev.destination_name,
                                    room_category: customHotelForm.room_category,
                                    sharing_basis: customHotelForm.sharing_basis,
                                    number_of_rooms: 1,
                                    number_of_nights: 1,
                                    check_in_date: prev.start_date,
                                    check_out_date: prev.end_date,
                                    meal_plan: customHotelForm.meal_plan,
                                    facilities: [],
                                    description: "",
                                    images: [],
                                    additional_details: "",
                                    sort_order: prev.hotels.length,
                                  },
                                ],
                              }));
                              setCustomHotelDay(null);
                            }}
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              {!(day.day_number === 0 || day.title === "Return Transit") && (
              <div className="d-none">
                <div className="d-flex flex-wrap justify-content-between align-items-center mb-2 gap-2">
                  <span className="small fw-bold text-navy">Sightseeing Places ({day.places.length})</span>
                  <div className="d-flex flex-wrap gap-2">
                    <CustomSelect
                      style={{ minWidth: 210, maxWidth: "100%" }}
                      value=""
                      placeholder="+ Add from Master Places..."
                      options={[
                        { value: "", label: "+ Add from Master Places..." },
                        ...filteredPlaces.map((tp) => ({ value: String(tp.id), label: `${tp.name} (${tp.destination_name})` })),
                      ]}
                      onChange={(val) => {
                        const tp = touristPlaces.find((x) => x.id === Number(val));
                        if (tp) addMasterPlaceToDay(dIdx, tp);
                      }}
                    />
                    <button type="button" className="btn btn-sm btn-outline-primary text-nowrap" onClick={() => addCustomPlaceToDay(dIdx)}>
                      + Custom Place
                    </button>
                  </div>
                </div>

                {day.places.map((p: ItineraryPlace, pIdx: number) => (
                  <div
                    key={pIdx}
                    draggable
                    onDragStart={() => setDragState({ dayIdx: dIdx, placeIdx: pIdx })}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handlePlaceDrop(dIdx, pIdx)}
                    className="bg-white border rounded p-2 mb-2"
                  >
                    <div className="row g-2 align-items-center">
                      <div className="col-auto text-muted cursor-pointer" title="Drag to reorder">
                        <i className="bi bi-grip-vertical fs-5" />
                      </div>
                      <div className="col-md-3">
                        <input
                          className="form-control form-control-sm fw-medium"
                          value={p.name}
                          onChange={(e) => {
                            const nextPlaces = [...day.places];
                            nextPlaces[pIdx] = { ...p, name: e.target.value };
                            updateDay(dIdx, { places: nextPlaces });
                          }}
                        />
                      </div>
                      <div className="col-md-2">
                        <CustomSelect
                          value={p.notes || ""}
                          placeholder="Time Slot"
                          options={[
                            { value: "", label: "Time Slot" },
                            { value: "Morning", label: "Morning" },
                            { value: "Afternoon", label: "Afternoon" },
                            { value: "Evening", label: "Evening" },
                            { value: "Night", label: "Night" },
                          ]}
                          onChange={(val) => {
                            const nextPlaces = [...day.places];
                            nextPlaces[pIdx] = { ...p, notes: val };
                            updateDay(dIdx, { places: nextPlaces });
                          }}
                        />
                      </div>
                      <div className="col-md-2">
                        <input
                          className="form-control form-control-sm"
                          placeholder="Duration"
                          value={p.duration}
                          onChange={(e) => {
                            const nextPlaces = [...day.places];
                            nextPlaces[pIdx] = { ...p, duration: e.target.value };
                            updateDay(dIdx, { places: nextPlaces });
                          }}
                        />
                      </div>
                      <div className="col-md-3">
                        <input
                          className="form-control form-control-sm"
                          placeholder="Description"
                          value={p.description}
                          onChange={(e) => {
                            const nextPlaces = [...day.places];
                            nextPlaces[pIdx] = { ...p, description: e.target.value };
                            updateDay(dIdx, { places: nextPlaces });
                          }}
                        />
                      </div>
                      <div className="col-auto d-flex gap-1 ms-auto">
                        <label className="btn btn-sm btn-outline-secondary mb-0" title="Upload Place Image">
                          <i className="bi bi-image" />
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => e.target.files?.[0] && uploadPlaceImage(dIdx, pIdx, e.target.files[0])}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => updateDay(dIdx, { places: day.places.filter((_, i) => i !== pIdx) })}
                        >
                          <i className="bi bi-x-lg" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              )}
              </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* STEP 4: Transportation */}
      {step === 2 && (
        <div className="saas-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
            <h6 className="fw-bold text-navy mb-0">Step 4: Transportation</h6>
            <div className="d-flex flex-wrap gap-2">
              <CustomSelect
                style={{ minWidth: 220, maxWidth: "100%" }}
                value=""
                placeholder="+ Add from Master Vehicles..."
                options={[
                  { value: "", label: "+ Add from Master Vehicles..." },
                  ...vehicles.map((v) => ({ value: String(v.id), label: `${v.name} (${v.vehicle_type})` })),
                ]}
                onChange={(val) => {
                  const v = vehicles.find((x) => x.id === Number(val));
                  if (!v) return;
                  setForm({
                    ...form,
                    vehicles: [
                      ...form.vehicles,
                      {
                        vehicle: v.id,
                        vehicle_type: v.vehicle_type,
                        vehicle_name: v.name,
                        seating_capacity: v.seating_capacity,
                        pickup_location: form.starting_location,
                        drop_location: form.starting_location,
                        transportation_details: v.description || v.pricing_details,
                        transport_price: v.base_price,
                        additional_notes: "",
                      },
                    ],
                  });
                }}
              />
              <CustomSelect
                style={{ minWidth: 190 }}
                value=""
                placeholder="+ Add Transport Mode..."
                options={[
                  { value: "", label: "+ Add Transport Mode..." },
                  { value: "Cab / Van", label: "Cab / Van" },
                  { value: "Bus", label: "Bus" },
                  { value: "Train", label: "Train" },
                  { value: "Flight", label: "Flight" },
                  { value: "Cruise", label: "Cruise" },
                ]}
                onChange={(mode) => {
                  if (!mode) return;
                  setForm({
                    ...form,
                    vehicles: [
                      ...form.vehicles,
                      {
                        vehicle: null,
                        vehicle_type: mode,
                        vehicle_name: "",
                        seating_capacity: mode === "Bus" ? 40 : mode === "Cab / Van" ? 4 : 1,
                        pickup_location: form.starting_location,
                        drop_location: form.destination_name,
                        transportation_details: "",
                        transport_price: 0,
                        additional_notes: "",
                      },
                    ],
                  });
                }}
              />
            </div>
          </div>

          {form.vehicles.map((v, idx) => {
            const mode = ["Bus", "Train", "Flight", "Cruise"].includes(v.vehicle_type)
              ? v.vehicle_type
              : "Cab / Van";
            const nameLabel =
              mode === "Flight"
                ? "Airline & Flight No."
                : mode === "Train"
                ? "Train Name & No."
                : mode === "Bus"
                ? "Bus Operator / Service"
                : mode === "Cruise"
                ? "Cruise Line / Ship Name"
                : "Vehicle Name";
            const pickupLabel =
              mode === "Flight"
                ? "Departure Airport"
                : mode === "Train"
                ? "Boarding Station"
                : mode === "Bus"
                ? "Boarding Point"
                : mode === "Cruise"
                ? "Embarkation Port"
                : "Pickup Location";
            const dropLabel =
              mode === "Flight"
                ? "Arrival Airport"
                : mode === "Train"
                ? "Destination Station"
                : mode === "Bus"
                ? "Dropping Point"
                : mode === "Cruise"
                ? "Disembarkation Port"
                : "Drop Location";
            const detailsLabel =
              mode === "Flight"
                ? "Cabin Class, Timing & Baggage"
                : mode === "Train"
                ? "Coach Class (e.g. 3A/2A/SL) & Timing"
                : mode === "Bus"
                ? "Seat/Sleeper Type & Timing"
                : mode === "Cruise"
                ? "Cabin/Deck Type & Sailing Time"
                : "Transportation Details";

            return (
              <div key={idx} className="border rounded p-3 mb-3 bg-light">
                <div className="row g-2">
                  <div className="col-md-3">
                    <label className="form-label small mb-0">Mode / Type</label>
                    <CustomSelect
                      value={v.vehicle_type}
                      options={[
                        { value: "Cab / Van", label: "Cab / Van" },
                        { value: "Sedan", label: "Sedan" },
                        { value: "SUV", label: "SUV" },
                        { value: "Tempo traveller", label: "Tempo traveller" },
                        { value: "Bus", label: "Bus" },
                        { value: "Train", label: "Train" },
                        { value: "Flight", label: "Flight" },
                        { value: "Cruise", label: "Cruise" },
                      ]}
                      onChange={(val) => {
                        const next = [...form.vehicles];
                        next[idx].vehicle_type = val;
                        setForm({ ...form, vehicles: next });
                      }}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small mb-0">{nameLabel}</label>
                    <input
                      className="form-control form-control-sm"
                      value={v.vehicle_name}
                      onChange={(e) => {
                        const next = [...form.vehicles];
                        next[idx].vehicle_name = e.target.value;
                        setForm({ ...form, vehicles: next });
                      }}
                    />
                  </div>
                  {mode === "Cab / Van" && (
                    <div className="col-md-2">
                      <label className="form-label small mb-0">Seating</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={v.seating_capacity}
                        onChange={(e) => {
                          const next = [...form.vehicles];
                          next[idx].seating_capacity = Number(e.target.value);
                          setForm({ ...form, vehicles: next });
                        }}
                      />
                    </div>
                  )}
                  {mode !== "Train" && mode !== "Flight" && (
                    <>
                      <div className="col-md-2">
                        <label className="form-label small mb-0">Total KM</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          placeholder="e.g. 350"
                          value={(v as any).total_km || ""}
                          onChange={(e) => {
                            const km = Number(e.target.value) || 0;
                            const next = [...form.vehicles];
                            (next[idx] as any).total_km = e.target.value;
                            const mv: any = vehicles.find((x: any) => x.id === v.vehicle);
                            const rate = Number((next[idx] as any).per_km_rate ?? mv?.per_km_rate ?? 0);
                            if (km > 0 && rate > 0) {
                              next[idx].transport_price = String(Math.round(km * rate));
                            }
                            setForm({ ...form, vehicles: next });
                          }}
                        />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small mb-0">Per KM (₹)</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          placeholder="e.g. 25"
                          value={(v as any).per_km_rate ?? (vehicles.find((x: any) => x.id === v.vehicle) as any)?.per_km_rate ?? ""}
                          onChange={(e) => {
                            const rate = Number(e.target.value) || 0;
                            const next = [...form.vehicles];
                            (next[idx] as any).per_km_rate = e.target.value;
                            const km = Number((next[idx] as any).total_km || 0);
                            if (km > 0 && rate > 0) {
                              next[idx].transport_price = String(Math.round(km * rate));
                            }
                            setForm({ ...form, vehicles: next });
                          }}
                        />
                      </div>
                    </>
                  )}
                  <div className="col-md-2">
                    <label className="form-label small mb-0">Price (₹)</label>
                    <input
                      type="number"
                      className="form-control form-control-sm"
                      value={v.transport_price}
                      onChange={(e) => {
                        const next = [...form.vehicles];
                        next[idx].transport_price = e.target.value;
                        setForm({ ...form, vehicles: next });
                      }}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small mb-0">{pickupLabel}</label>
                    <input
                      className="form-control form-control-sm"
                      value={v.pickup_location}
                      onChange={(e) => {
                        const next = [...form.vehicles];
                        next[idx].pickup_location = e.target.value;
                        setForm({ ...form, vehicles: next });
                      }}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small mb-0">{dropLabel}</label>
                    <input
                      className="form-control form-control-sm"
                      value={v.drop_location}
                      onChange={(e) => {
                        const next = [...form.vehicles];
                        next[idx].drop_location = e.target.value;
                        setForm({ ...form, vehicles: next });
                      }}
                    />
                  </div>
                  {mode !== "Train" && (
                    <div className="col-md-4">
                      <label className="form-label small mb-0">{detailsLabel}</label>
                      <input
                        className="form-control form-control-sm"
                        value={v.transportation_details}
                        onChange={(e) => {
                          const next = [...form.vehicles];
                          next[idx].transportation_details = e.target.value;
                          setForm({ ...form, vehicles: next });
                        }}
                      />
                    </div>
                  )}
                  <div className="col-md-2 d-flex align-items-end justify-content-end ms-auto">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() =>
                        setForm({ ...form, vehicles: form.vehicles.filter((_, i) => i !== idx) })
                      }
                    >
                      Remove
                    </button>
                  </div>
                  {(mode === "Train" || mode === "Flight") && (
                    <>
                      <div className="col-md-2">
                        <label className="form-label small mb-0">Dep Time</label>
                        <input
                          className="form-control form-control-sm"
                          placeholder={mode === "Flight" ? "08:45" : "06:20"}
                          value={(v as any).dep_time || ""}
                          onChange={(e) => {
                            const next = [...form.vehicles];
                            (next[idx] as any).dep_time = e.target.value;
                            setForm({ ...form, vehicles: next });
                          }}
                        />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small mb-0">Arr Time</label>
                        <input
                          className="form-control form-control-sm"
                          placeholder={mode === "Flight" ? "11:50" : "13:50"}
                          value={(v as any).arr_time || ""}
                          onChange={(e) => {
                            const next = [...form.vehicles];
                            (next[idx] as any).arr_time = e.target.value;
                            setForm({ ...form, vehicles: next });
                          }}
                        />
                      </div>
                      {mode === "Flight" && (
                        <div className="col-12 mt-1">
                          <label className="form-label small mb-0">Baggage Info &amp; Flight Rate Note</label>
                          <textarea
                            rows={2}
                            className="form-control form-control-sm"
                            placeholder={"Baggage Information: 15 Kg Check in (1 Piece) & 07 Kg Hand Baggage\nNote: Flight Rate as on Today Date, It may vary at the time of booking"}
                            value={v.additional_notes || ""}
                            onChange={(e) => {
                              const next = [...form.vehicles];
                              next[idx] = { ...next[idx], additional_notes: e.target.value };
                              setForm({ ...form, vehicles: next });
                            }}
                          />
                        </div>
                      )}
                    </>
                  )}
                  {["Train", "Flight", "Bus", "Cruise"].includes(mode) && (
                    <div className="col-12 mt-2">
                      <div className="border rounded p-2 bg-white">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="small fw-semibold text-navy">Schedule Legs (Onward / Return)</span>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm py-0 px-2"
                            style={{ fontSize: "0.72rem" }}
                            onClick={() => {
                              const next = [...form.vehicles];
                              const legs = [...((next[idx] as any).schedule_legs || [])];
                              legs.push({ direction: "Onward", trip: "", name: "", number: "", dep_time: "", arr_time: "" });
                              (next[idx] as any).schedule_legs = legs;
                              setForm({ ...form, vehicles: next });
                            }}
                          >
                            + Add Leg
                          </button>
                        </div>
                        {((v as any).schedule_legs || []).map((leg: any, lIdx: number) => {
                          const updateLeg = (patch: Record<string, string>) => {
                            const next = [...form.vehicles];
                            const legs = [...((next[idx] as any).schedule_legs || [])];
                            legs[lIdx] = { ...legs[lIdx], ...patch };
                            (next[idx] as any).schedule_legs = legs;
                            setForm({ ...form, vehicles: next });
                          };
                    return (
                            <div key={lIdx} className="row g-2 align-items-end mb-2">
                              <div className="col-md-2">
                                <label className="form-label small mb-0">Direction</label>
                                <CustomSelect
                                  value={leg.direction}
                                  options={[
                                    { value: "Onward", label: "Onward" },
                                    { value: "Return", label: "Return" },
                                  ]}
                                  onChange={(val) => updateLeg({ direction: String(val) })}
                                />
                              </div>
                              <div className="col-md-7">
                                <label className="form-label small mb-0">Trip / Route</label>
                                <input className="form-control form-control-sm" placeholder="e.g. Coimbatore - Chennai" value={leg.trip} onChange={(e) => updateLeg({ trip: e.target.value })} />
                              </div>
                              {mode === "Train" && null}
                              <div className="col-md-1">
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm w-100"
                                  onClick={() => {
                                    const next = [...form.vehicles];
                                    const legs = [...((next[idx] as any).schedule_legs || [])].filter((_: any, i: number) => i !== lIdx);
                                    (next[idx] as any).schedule_legs = legs;
                                    setForm({ ...form, vehicles: next });
                                  }}
                                >
                                  &times;
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STEP 5: Tariff and Pricing */}
      {step === 4 && (() => {
        const totalPax = Math.max(1, Number(form.adults || 0) + Number(form.children || 0));
        const autoTransport = Object.values(dayTransportMeta).reduce((sum, t) => {
          const tMode = t.mode || "Road Vehicle";
          const daysCount = Math.max(1, Number(form.number_of_days || form.days.length || 1));
          return sum + (tMode === "Road Vehicle" ? Number(t.dayCost || 0) * daysCount : Number(t.dayCost || 0));
        }, 0);
        const autoHotels = Object.values(dayHotelMeta).reduce((sum, m) => {
          const rCount = m.sharings.reduce((s, r) => s + Math.max(1, Number(r.rooms || 1)), 0);
          return sum + Number(m.rate || 0) * rCount * Math.max(1, Number(m.nights || 1));
        }, 0);
        const autoActs = Number(form.cost.additional_activities_cost || 0) + Number(form.cost.food_cost || 0);
        void markupPct;
        void totalPax;
        return (
        <div className="saas-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 rounded border bg-white mb-3" style={{ borderLeft: "4px solid #7C3AED" }}>
            <div>
              <h6 className="fw-bold text-navy mb-0">Step 4: Tariff &amp; Pricing Snapshot</h6>
              <small className="text-muted">Review auto-calculated day charges, apply margin &amp; GST, and finalize quote.</small>
            </div>
            <div className="px-3 py-2 rounded border text-end bg-light">
              <div className="fw-bold" style={{ fontSize: "0.68rem", color: "#7C3AED", letterSpacing: "0.4px" }}>FINAL TOTAL (AFTER GST)</div>
              <div className="fw-bold text-navy fs-5">{formatINR(activeTotals.final_total)}</div>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-medium">Total Pax</label>
              <input className="form-control form-control-sm" placeholder="e.g. 40 Students" value={form.cost.passengers_summary} onChange={(e) => setForm({ ...form, cost: { ...form.cost, passengers_summary: e.target.value } })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Rooms Sharing</label>
              <CustomSelect
                value={
                  [
                    "02 Sharing Basis (A/C)",
                    "02 Sharing Basis (Non-A/C)",
                    "03 Sharing Basis (A/C)",
                    "03 Sharing Basis (Non-A/C)",
                    "04 Sharing Basis (A/C)",
                    "04 Sharing Basis (Non-A/C)",
                    "05 Sharing Basis (Non-A/C)",
                    "06 Sharing Basis (Non-A/C)",
                    "Couple / Double Sharing (A/C)",
                  ].includes(form.cost.accommodation_label || "")
                    ? form.cost.accommodation_label
                    : "__custom__"
                }
                options={[
                  { value: "02 Sharing Basis (A/C)", label: "02 Sharing Basis (A/C)" },
                  { value: "02 Sharing Basis (Non-A/C)", label: "02 Sharing Basis (Non-A/C)" },
                  { value: "03 Sharing Basis (A/C)", label: "03 Sharing Basis (A/C)" },
                  { value: "03 Sharing Basis (Non-A/C)", label: "03 Sharing Basis (Non-A/C)" },
                  { value: "04 Sharing Basis (A/C)", label: "04 Sharing Basis (A/C)" },
                  { value: "04 Sharing Basis (Non-A/C)", label: "04 Sharing Basis (Non-A/C)" },
                  { value: "05 Sharing Basis (Non-A/C)", label: "05 Sharing Basis (Non-A/C)" },
                  { value: "06 Sharing Basis (Non-A/C)", label: "06 Sharing Basis (Non-A/C)" },
                  { value: "Couple / Double Sharing (A/C)", label: "Couple / Double Sharing (A/C)" },
                  { value: "__custom__", label: "Custom..." },
                ]}
                onChange={(val) => {
                  if (val === "__custom__") {
                    setForm({ ...form, cost: { ...form.cost, accommodation_label: "" } });
                  } else {
                    setForm({ ...form, cost: { ...form.cost, accommodation_label: String(val) } });
                  }
                }}
              />
              {![
                "02 Sharing Basis (A/C)",
                "02 Sharing Basis (Non-A/C)",
                "03 Sharing Basis (A/C)",
                "03 Sharing Basis (Non-A/C)",
                "04 Sharing Basis (A/C)",
                "04 Sharing Basis (Non-A/C)",
                "05 Sharing Basis (Non-A/C)",
                "06 Sharing Basis (Non-A/C)",
                "Couple / Double Sharing (A/C)",
              ].includes(form.cost.accommodation_label || "") && (
                <input
                  className="form-control form-control-sm mt-1"
                  placeholder="Enter custom sharing basis..."
                  value={form.cost.accommodation_label || ""}
                  onChange={(e) => setForm({ ...form, cost: { ...form.cost, accommodation_label: e.target.value } })}
                />
              )}
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Food Included</label>
              <input
                className="form-control form-control-sm"
                placeholder="e.g. 09 Times"
                value={form.cost.food_label || ""}
                onChange={(e) => setForm({ ...form, cost: { ...form.cost, food_label: e.target.value } })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Transportation</label>
              <CustomSelect
                value={
                  [
                    "53 Seater Bus (Non-A/C)",
                    "53 Seater Bus (A/C)",
                    "49 Seater Bus (A/C)",
                    "49 Seater Bus (Non-A/C)",
                    "35 Seater Mini Bus (A/C)",
                    "21 Seater Coach (A/C)",
                    "17 Seater Tempo Traveller (A/C)",
                    "12 Seater Tempo Traveller (A/C)",
                    "Innova Crysta (A/C)",
                    "Sedan (A/C)",
                    "Train + Local Bus / Tempo Traveller",
                    "Flight + Local Coach (A/C)",
                  ].includes(form.cost.transportation_label || "")
                    ? form.cost.transportation_label
                    : "__custom__"
                }
                options={[
                  { value: "53 Seater Bus (Non-A/C)", label: "53 Seater Bus (Non-A/C)" },
                  { value: "53 Seater Bus (A/C)", label: "53 Seater Bus (A/C)" },
                  { value: "49 Seater Bus (A/C)", label: "49 Seater Bus (A/C)" },
                  { value: "49 Seater Bus (Non-A/C)", label: "49 Seater Bus (Non-A/C)" },
                  { value: "35 Seater Mini Bus (A/C)", label: "35 Seater Mini Bus (A/C)" },
                  { value: "21 Seater Coach (A/C)", label: "21 Seater Coach (A/C)" },
                  { value: "17 Seater Tempo Traveller (A/C)", label: "17 Seater Tempo Traveller (A/C)" },
                  { value: "12 Seater Tempo Traveller (A/C)", label: "12 Seater Tempo Traveller (A/C)" },
                  { value: "Innova Crysta (A/C)", label: "Innova Crysta (A/C)" },
                  { value: "Sedan (A/C)", label: "Sedan (A/C)" },
                  { value: "Train + Local Bus / Tempo Traveller", label: "Train + Local Bus / Tempo Traveller" },
                  { value: "Flight + Local Coach (A/C)", label: "Flight + Local Coach (A/C)" },
                  { value: "__custom__", label: "Custom..." },
                ]}
                onChange={(val) => {
                  if (val === "__custom__") {
                    setForm({ ...form, cost: { ...form.cost, transportation_label: "" } });
                  } else {
                    setForm({ ...form, cost: { ...form.cost, transportation_label: String(val) } });
                  }
                }}
              />
              {![
                "53 Seater Bus (Non-A/C)",
                "53 Seater Bus (A/C)",
                "49 Seater Bus (A/C)",
                "49 Seater Bus (Non-A/C)",
                "35 Seater Mini Bus (A/C)",
                "21 Seater Coach (A/C)",
                "17 Seater Tempo Traveller (A/C)",
                "12 Seater Tempo Traveller (A/C)",
                "Innova Crysta (A/C)",
                "Sedan (A/C)",
                "Train + Local Bus / Tempo Traveller",
                "Flight + Local Coach (A/C)",
              ].includes(form.cost.transportation_label || "") && (
                <input
                  className="form-control form-control-sm mt-1"
                  placeholder="Enter custom transportation..."
                  value={form.cost.transportation_label || ""}
                  onChange={(e) => setForm({ ...form, cost: { ...form.cost, transportation_label: e.target.value } })}
                />
              )}
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Total Cost (Per Head ₹)</label>
              <input
                type="number"
                className="form-control form-control-sm"
                placeholder="e.g. 5500"
                value={perPersonInput !== "" ? perPersonInput : (() => {
                  const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
                  const pkg = Number(form.cost.package_cost || 0);
                  return pkg > 0 ? String(Math.round((pkg / pax) * 100) / 100) : "";
                })()}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPerPersonInput(raw);
                  const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
                  const pp = raw === "" ? 0 : Number(raw);
                  if (!isNaN(pp)) {
                    setForm({ ...form, cost: { ...form.cost, package_cost: String(Math.round(pp * pax * 100) / 100) } });
                  }
                }}
              />
            </div>
            <div className="col-md-4 position-relative">
              <label className="form-label small fw-medium">Services Included</label>
              {(() => {
                const serviceOptions = [
                  "Entry Tickets",
                  "Jeep Safari",
                  "Campfire",
                  "DJ Music",
                  "Boating",
                  "Guide Charges",
                  "Toll & Parking",
                  "Water Bottles",
                ];
                const selectedServices = (form.cost.override_reason || "")
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean);
                return (
                  <>
                    <button
                      type="button"
                      className="form-select form-select-sm text-start text-truncate"
                      onClick={() => setServicesDropdownOpen((o) => !o)}
                    >
                      {selectedServices.length > 0 ? selectedServices.join(", ") : "Select Services"}
                    </button>
                    {servicesDropdownOpen && (
                      <>
                        <div
                          onClick={() => setServicesDropdownOpen(false)}
                          style={{ position: "fixed", inset: 0, zIndex: 1040 }}
                        />
                        <div
                          className="position-absolute start-0 end-0 bg-white border rounded-3 shadow p-2 mt-1"
                          style={{ zIndex: 1050, minWidth: 240 }}
                        >
                          <div className="d-flex flex-column gap-1" style={{ maxHeight: 200, overflowY: "auto" }}>
                            {serviceOptions.map((srv) => {
                              const isChecked = selectedServices.some((s) => s.toLowerCase() === srv.toLowerCase());
                              return (
                                <label
                                  key={srv}
                                  className="d-flex align-items-center gap-2 px-2 py-1 rounded-2"
                                  style={{ cursor: "pointer", fontSize: "0.85rem", backgroundColor: isChecked ? "#eff6ff" : "transparent" }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const next = isChecked
                                        ? selectedServices.filter((s) => s.toLowerCase() !== srv.toLowerCase())
                                        : [...selectedServices, srv];
                                      setForm({ ...form, cost: { ...form.cost, override_reason: next.join(", ") } });
                                    }}
                                  />
                                  <span>{srv}</span>
                                </label>
                              );
                            })}
                          </div>
                          <div className="d-flex gap-1 mt-2 pt-2 border-top">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Type custom service..."
                              value={customServiceInput}
                              onChange={(e) => setCustomServiceInput(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-navy"
                              onClick={() => {
                                const val = customServiceInput.trim();
                                if (!val) return;
                                if (!selectedServices.some((s) => s.toLowerCase() === val.toLowerCase())) {
                                  setForm({ ...form, cost: { ...form.cost, override_reason: [...selectedServices, val].join(", ") } });
                                }
                                setCustomServiceInput("");
                              }}
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="col-md-4 position-relative">
              <label className="form-label small fw-medium">Compliment Services</label>
              {(() => {
                const complimentOptions = [
                  "Photography",
                  "Snacks",
                  "Welcome Drink",
                  "Campfire",
                  "DJ Music",
                  "Cake / Celebration",
                  "Water Bottles",
                ];
                const selectedCompliments = ((form.cost as any).compliment_services || "")
                  .split(",")
                  .map((s: string) => s.trim())
                  .filter(Boolean);
                return (
                  <>
                    <button
                      type="button"
                      className="form-select form-select-sm text-start text-truncate"
                      onClick={() => setComplimentDropdownOpen((o) => !o)}
                    >
                      {selectedCompliments.length > 0 ? selectedCompliments.join(", ") : "Select Compliment Services"}
                    </button>
                    {complimentDropdownOpen && (
                      <>
                        <div
                          onClick={() => setComplimentDropdownOpen(false)}
                          style={{ position: "fixed", inset: 0, zIndex: 1040 }}
                        />
                        <div
                          className="position-absolute start-0 end-0 bg-white border rounded-3 shadow p-2 mt-1"
                          style={{ zIndex: 1050, minWidth: 240 }}
                        >
                          <div className="d-flex flex-column gap-1" style={{ maxHeight: 200, overflowY: "auto" }}>
                            {complimentOptions.map((cmp) => {
                              const isChecked = selectedCompliments.some((s: string) => s.toLowerCase() === cmp.toLowerCase());
                              return (
                                <label
                                  key={cmp}
                                  className="d-flex align-items-center gap-2 px-2 py-1 rounded-2"
                                  style={{ cursor: "pointer", fontSize: "0.85rem", backgroundColor: isChecked ? "#eff6ff" : "transparent" }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const next = isChecked
                                        ? selectedCompliments.filter((s: string) => s.toLowerCase() !== cmp.toLowerCase())
                                        : [...selectedCompliments, cmp];
                                      setForm({ ...form, cost: { ...form.cost, compliment_services: next.join(", ") } as any });
                                    }}
                                  />
                                  <span>{cmp}</span>
                                </label>
                              );
                            })}
                          </div>
                          <div className="d-flex gap-1 mt-2 pt-2 border-top">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Type custom compliment..."
                              value={customComplimentInput}
                              onChange={(e) => setCustomComplimentInput(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-navy"
                              onClick={() => {
                                const val = customComplimentInput.trim();
                                if (!val) return;
                                if (!selectedCompliments.some((s: string) => s.toLowerCase() === val.toLowerCase())) {
                                  setForm({ ...form, cost: { ...form.cost, compliment_services: [...selectedCompliments, val].join(", ") } as any });
                                }
                                setCustomComplimentInput("");
                              }}
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Additional Activities</label>
              <input className="form-control form-control-sm" placeholder="e.g. Jeep Safari, Boat House" value={form.cost.additional_activities_label} onChange={(e) => setForm({ ...form, cost: { ...form.cost, additional_activities_label: e.target.value } })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">GST %</label>
              <input type="number" className="form-control form-control-sm" value={form.cost.gst_percentage} onChange={(e) => setForm({ ...form, cost: { ...form.cost, gst_percentage: e.target.value } })} />
            </div>

            <div className="col-12 mt-2 d-none">
              <details className="border rounded-3 p-2 bg-light">
                <summary className="small fw-semibold text-muted" style={{ cursor: "pointer" }}>
                  Internal Costing &amp; Settings (Hotel / Transport / Profit / GST)
                </summary>
                <div className="row g-3 mt-1">
            <div className="col-md-4">
              <label className="form-label small fw-medium">Pricing Mode</label>
              <CustomSelect
                value={form.cost.pricing_mode}
                options={[
                  { value: "GROUP", label: "Group Package" },
                  { value: "PER_PERSON", label: "Per Person" },
                  { value: "CUSTOM", label: "Custom" },
                ]}
                onChange={(val) => setForm({ ...form, cost: { ...form.cost, pricing_mode: val as any } })}
              />
            </div>

            <div className="col-md-2">
              <label className="form-label small fw-medium">Total Pax</label>
              <input
                type="number"
                min={1}
                className="form-control form-control-sm"
                value={(form.adults || 0) + (form.children || 0)}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    setForm({ ...form, adults: "" as any, children: 0 });
                    return;
                  }
                  const oldPax = Math.max(1, (Number(form.adults) || 0) + (Number(form.children) || 0));
                  const val = Math.max(1, Number(raw) || 1);
                  const currentPP = oldPax > 0 ? Number(form.cost.package_cost || 0) / oldPax : 0;
                  const nextPackageCost = currentPP > 0 ? String(Math.round(currentPP * val * 100) / 100) : form.cost.package_cost;
                  setForm({ ...form, adults: val, children: 0, cost: { ...form.cost, package_cost: nextPackageCost } });
                }}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">Per Person (₹)</label>
              <input
                type="number"
                className="form-control form-control-sm"
                placeholder="0"
                value={perPersonInput !== "" ? perPersonInput : (() => {
                  const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
                  const pkg = Number(form.cost.package_cost || 0);
                  return pkg > 0 ? String(Math.round((pkg / pax) * 100) / 100) : "";
                })()}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPerPersonInput(raw);
                  const pax = Math.max(1, (form.adults || 0) + (form.children || 0));
                  const pp = raw === "" ? 0 : Number(raw);
                  if (!isNaN(pp)) {
                    setForm({ ...form, cost: { ...form.cost, package_cost: String(Math.round(pp * pax * 100) / 100) } });
                  }
                }}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">Final Total (₹)</label>
              <input
                type="number"
                className="form-control form-control-sm fw-bold"
                value={form.cost.manual_override && canOverridePrice ? form.cost.final_total : calculatedTotals.final_total}
                disabled={!(form.cost.manual_override && canOverridePrice)}
                onChange={(e) => setForm({ ...form, cost: { ...form.cost, final_total: e.target.value } })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Hotel Price (₹) · Auto</label>
              <input type="text" className="form-control form-control-sm bg-light fw-semibold" value={formatINR(autoHotels)} readOnly />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Transport Price (₹) · Auto</label>
              <input type="text" className="form-control form-control-sm bg-light fw-semibold" value={formatINR(autoTransport)} readOnly />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Profit (₹)</label>
              <input
                type="number"
                className="form-control form-control-sm"
                placeholder="0"
                value={profitAmt}
                onChange={(e) => {
                  const p = e.target.value;
                  setProfitAmt(p);
                  const newPkg = Math.round(autoHotels + autoTransport + autoActs + (Number(p) || 0));
                  setForm({ ...form, cost: { ...form.cost, package_cost: String(newPkg) } });
                }}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium text-primary">Total Cost (₹)</label>
              <input
                type="text"
                className="form-control form-control-sm fw-bold text-primary bg-light"
                value={formatINR(Number(form.cost.package_cost || 0))}
                readOnly
              />
            </div>

            {canOverridePrice && (
              <div className="col-12">
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    checked={form.cost.manual_override}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cost: {
                          ...form.cost,
                          manual_override: e.target.checked,
                          ...(e.target.checked ? { final_total: String(calculatedTotals.final_total) } : {}),
                        },
                      })
                    }
                  />
                  <label className="form-check-label small">Manual Price Override (Authorized)</label>
                </div>
              </div>
            )}

            <div className="col-12">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="discountModeToggle"
                    checked={discountMode}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDiscountMode(checked);
                      if (checked && discountTiers.length === 0) {
                        setDiscountTiers([createEmptyDiscountTier()]);
                      }
                    }}
                  />
                  <label className="form-check-label small fw-semibold text-primary" htmlFor="discountModeToggle">
                    Discount (Use separate discounted rates for PDF &amp; Website)
                  </label>
                </div>
                {discountMode && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setDiscountTiers([...discountTiers, createEmptyDiscountTier()])}
                  >
                    + Add Discount
                  </button>
                )}
              </div>
            </div>

            {discountMode && discountTiers.map((tier, tIdx) => {
              const tierTotals = calcTierTotals(tier);
              const isLatest = tIdx === discountTiers.length - 1;
              const updateTier = (patch: Partial<typeof tier>) => {
                const next = [...discountTiers];
                next[tIdx] = { ...next[tIdx], ...patch };
                setDiscountTiers(next);
              };
              return (
                <div key={tIdx} className="col-12">
                  <div className={`border rounded p-3 ${isLatest ? "border-primary bg-light" : "border-secondary-subtle bg-white opacity-75"}`}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="small fw-bold text-primary">
                        Discount #{tIdx + 1}{" "}
                        {isLatest && <span className="badge bg-primary ms-1">Active (Sent to PDF &amp; Website)</span>}
                      </div>
                      {discountTiers.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-0 px-2"
                          onClick={() => setDiscountTiers(discountTiers.filter((_, idx) => idx !== tIdx))}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="row g-3">
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">Total Pax</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min={1}
                          value={(form.adults || 0) + (form.children || 0)}
                          onChange={(e) => {
                            const total = Math.max(1, Number(e.target.value || 1));
                            const children = Math.min(form.children || 0, total - 1);
                            setForm({ ...form, adults: total - children, children });
                          }}
                        />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">Total Cost (₹)</label>
                        <input type="number" className="form-control form-control-sm" value={tier.package_cost} onChange={(e) => updateTier({ package_cost: e.target.value })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">GST %</label>
                        <input type="number" className="form-control form-control-sm" value={tier.gst_percentage} onChange={(e) => updateTier({ gst_percentage: e.target.value })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">Other Charges</label>
                        <input type="number" className="form-control form-control-sm" value={tier.other_charges} onChange={(e) => updateTier({ other_charges: e.target.value })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">Discount (₹)</label>
                        <input type="number" className="form-control form-control-sm" value={tier.discount} onChange={(e) => updateTier({ discount: e.target.value })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-medium">Final Total (₹)</label>
                        <input
                          type="number"
                          className="form-control form-control-sm fw-bold"
                          value={tier.manual_override && canOverridePrice ? tier.final_total : tierTotals.final_total}
                          disabled={!(tier.manual_override && canOverridePrice)}
                          onChange={(e) => updateTier({ final_total: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-medium text-primary">Per Person Amount (₹)</label>
                        <input
                          type="text"
                          className="form-control form-control-sm fw-bold text-primary bg-white"
                          value={formatINR(tierTotals.per_person_cost)}
                          readOnly
                        />
                      </div>
                      {canOverridePrice && (
                        <div className="col-12">
                          <div className="form-check form-switch">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              checked={tier.manual_override}
                              onChange={(e) =>
                                updateTier({
                                  manual_override: e.target.checked,
                                  ...(e.target.checked ? { final_total: String(tierTotals.final_total) } : {}),
                                })
                              }
                            />
                            <label className="form-check-label small">Manual Price Override (Authorized)</label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
                </div>
              </details>
            </div>

            <div className="col-12">
              <div className="bg-warm border rounded p-3 d-flex justify-content-between align-items-center">
                <span className="small text-muted">
                  GST: <strong>{formatINR(activeTotals.gst_amount)}</strong> &bull; Per Person: <strong>{formatINR(activeTotals.per_person_cost)}</strong>
                </span>
                <span className="fs-5 fw-bold text-navy">Grand Total: {formatINR(activeTotals.final_total)}</span>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* STEP 6: Package Information */}
      {step === 5 && (
        <div className="d-flex flex-column gap-3">
          <div className="saas-card p-4">
            <h6 className="fw-bold text-navy mb-3">Step 5: Inclusions &amp; Exclusions</h6>
            <div className="row g-4">
              <div className="col-md-6">
                <div className="d-flex justify-content-between mb-2">
                  <strong className="small">Package Inclusions</strong>
                  <button type="button" className="btn btn-sm btn-outline-primary py-0" onClick={() => setForm({ ...form, inclusions: [...form.inclusions, { text: "", sort_order: form.inclusions.length }] })}>+ Add</button>
                </div>
                {form.inclusions.map((inc: any, i) => (
                  <div key={i} className={`d-flex gap-2 align-items-center mb-2 ${inc._unchecked ? "opacity-50" : ""}`}>
                    <input
                      type="checkbox"
                      className="form-check-input mt-0 flex-shrink-0"
                      checked={!inc._unchecked}
                      onChange={() => {
                        const next = [...form.inclusions];
                        next[i] = { ...next[i], _unchecked: !inc._unchecked } as any;
                        setForm({ ...form, inclusions: next });
                      }}
                    />
                    <input className="form-control form-control-sm" value={inc.text} onChange={(e) => { const next = [...form.inclusions]; next[i].text = e.target.value; setForm({ ...form, inclusions: next }); }} />
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setForm({ ...form, inclusions: form.inclusions.filter((_, idx) => idx !== i) })}>&times;</button>
                  </div>
                ))}
              </div>

              <div className="col-md-6">
                <div className="d-flex justify-content-between mb-2">
                  <strong className="small">Package Exclusions</strong>
                  <button type="button" className="btn btn-sm btn-outline-primary py-0" onClick={() => setForm({ ...form, exclusions: [...form.exclusions, { text: "", sort_order: form.exclusions.length }] })}>+ Add</button>
                </div>
                {form.exclusions.map((exc: any, i) => (
                  <div key={i} className={`d-flex gap-2 align-items-center mb-2 ${exc._unchecked ? "opacity-50" : ""}`}>
                    <input
                      type="checkbox"
                      className="form-check-input mt-0 flex-shrink-0"
                      checked={!exc._unchecked}
                      onChange={() => {
                        const next = [...form.exclusions];
                        next[i] = { ...next[i], _unchecked: !exc._unchecked } as any;
                        setForm({ ...form, exclusions: next });
                      }}
                    />
                    <input className="form-control form-control-sm" value={exc.text} onChange={(e) => { const next = [...form.exclusions]; next[i].text = e.target.value; setForm({ ...form, exclusions: next }); }} />
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setForm({ ...form, exclusions: form.exclusions.filter((_, idx) => idx !== i) })}>&times;</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 7: Terms & Cancellation */}
      {step === 6 && (
        <div className="d-flex flex-column gap-3">
          <div className="saas-card p-4">
            <h6 className="fw-bold text-navy mb-3">Step 6: Payment Terms &amp; Cancellation Policy</h6>

            <div className="mb-4">
              <div className="d-flex justify-content-between mb-2">
                <strong className="small">Payment Terms (Tour Payment by Guest)</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0"
                  onClick={() =>
                    setForm({
                      ...form,
                      terms: [
                        ...form.terms,
                        { category: "PAYMENT_TERM", title: "", content: "", days_prior: "", charge_percentage: "", sort_order: form.terms.length },
                      ],
                    })
                  }
                >
                  + Add
                </button>
              </div>
              {form.terms
                .map((t, idx) => ({ t, idx }))
                .filter(({ t }) => t.category === "PAYMENT_TERM")
                .map(({ t, idx }) => (
                  <div key={idx} className="d-flex gap-2 align-items-center mb-2">
                    <input
                      className="form-control form-control-sm"
                      placeholder="e.g. The guest will have to make the 50% payment for confirming the services."
                      value={t.content}
                      onChange={(e) => {
                        const next = [...form.terms];
                        next[idx] = { ...next[idx], content: e.target.value };
                        setForm({ ...form, terms: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setForm({ ...form, terms: form.terms.filter((_, i) => i !== idx) })}
                    >
                      &times;
                    </button>
                  </div>
                ))}
            </div>

            <div className="mb-4">
              <div className="d-flex justify-content-between mb-2">
                <strong className="small">Cancellation Policy Notes</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0"
                  onClick={() =>
                    setForm({
                      ...form,
                      terms: [
                        ...form.terms,
                        { category: "CANCELLATION_NOTE", title: "", content: "", days_prior: "", charge_percentage: "", sort_order: form.terms.length },
                      ],
                    })
                  }
                >
                  + Add
                </button>
              </div>
              {form.terms
                .map((t, idx) => ({ t, idx }))
                .filter(({ t }) => t.category === "CANCELLATION_NOTE")
                .map(({ t, idx }) => (
                  <div key={idx} className="d-flex gap-2 align-items-center mb-2">
                    <input
                      className="form-control form-control-sm"
                      placeholder="e.g. Cancellation charges will be calculated on Gross Tour cost..."
                      value={t.content}
                      onChange={(e) => {
                        const next = [...form.terms];
                        next[idx] = { ...next[idx], content: e.target.value };
                        setForm({ ...form, terms: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setForm({ ...form, terms: form.terms.filter((_, i) => i !== idx) })}
                    >
                      &times;
                    </button>
                  </div>
                ))}
            </div>

            <div>
              <div className="d-flex justify-content-between mb-2">
                <strong className="small">Cancellation Rules (Slab Table)</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0"
                  onClick={() =>
                    setForm({
                      ...form,
                      terms: [
                        ...form.terms,
                        { category: "CANCELLATION_RULE", title: "", content: "", days_prior: "", charge_percentage: "", sort_order: form.terms.length },
                      ],
                    })
                  }
                >
                  + Add
                </button>
              </div>
              {form.terms
                .map((t, idx) => ({ t, idx }))
                .filter(({ t }) => t.category === "CANCELLATION_RULE")
                .map(({ t, idx }) => (
                  <div key={idx} className="row g-2 align-items-center mb-2">
                    <div className="col-md-6">
                      <input
                        className="form-control form-control-sm"
                        placeholder="e.g. 10 Days Before"
                        value={t.days_prior}
                        onChange={(e) => {
                          const next = [...form.terms];
                          next[idx] = { ...next[idx], days_prior: e.target.value };
                          setForm({ ...form, terms: next });
                        }}
                      />
                    </div>
                    <div className="col-md-5">
                      <input
                        className="form-control form-control-sm"
                        placeholder="e.g. 25%"
                        value={t.charge_percentage}
                        onChange={(e) => {
                          const next = [...form.terms];
                          next[idx] = { ...next[idx], charge_percentage: e.target.value };
                          setForm({ ...form, terms: next });
                        }}
                      />
                    </div>
                    <div className="col-md-1">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() => setForm({ ...form, terms: form.terms.filter((_, i) => i !== idx) })}
                      >
                        &times;
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="saas-card p-4 mb-3">
            <label className="form-label small fw-bold text-navy mb-2">Closing Note / Footer Message</label>
            <textarea
              rows={2}
              className="form-control form-control-sm"
              value={(form as any).closing_note ?? "*** Expecting your esteemed presence with us ***\nTHANK YOU"}
              onChange={(e) => setForm({ ...form, closing_note: e.target.value } as any)}
            />
          </div>

          <div className="saas-card p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-navy mb-0">Bank Details Visibility &amp; Payment Account</h6>
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={form.show_bank_details}
                  onChange={(e) => setForm({ ...form, show_bank_details: e.target.checked })}
                />
                <label className="form-check-label small fw-medium">Show Bank Details to Customer</label>
              </div>
            </div>
            {form.show_bank_details && company?.bank_accounts && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small">Select Bank Account</label>
                  <select
                    className="form-select form-select-sm"
                    value={(form.selected_bank_account as any)?.id || ""}
                    onChange={(e) => {
                      const bank = company.bank_accounts.find((b) => b.id === e.target.value);
                      if (bank) setForm({ ...form, selected_bank_account: bank });
                    }}
                  >
                    {company.bank_accounts.map((b) => (
                      <option key={b.id} value={b.id}>{b.label} — {b.bank_name} ({b.account_no})</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small">Payment Methods Note</label>
                  <input className="form-control form-control-sm" value={form.payment_methods_text} onChange={(e) => setForm({ ...form, payment_methods_text: e.target.value })} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 8: Preview & Publish */}
      {step === 7 && (
        <div className="d-flex flex-column gap-3">
          {warnings.length > 0 && (
            <div className="alert alert-warning border-warning">
              <h6 className="fw-bold mb-2">
                <i className="bi bi-exclamation-triangle-fill me-2" />
                Consistency Check — Employee Confirmation Required
              </h6>
              <ul className="small mb-2">
                {warnings.map((w, idx) => (
                  <li key={idx}>{w.message}</li>
                ))}
              </ul>
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="confirmWarnings"
                  checked={form.consistency_confirmed || false}
                  onChange={(e) => setForm({ ...form, consistency_confirmed: e.target.checked })}
                />
                <label className="form-check-label small fw-semibold" htmlFor="confirmWarnings">
                  I have reviewed these details and confirm they are intentional.
                </label>
              </div>
            </div>
          )}

          {(publishResult || form.active_share_token) && (
            <div className="alert alert-success d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <strong>Published (v{publishResult?.version || form.current_version})!</strong> Public Link:{" "}
                <code>{window.location.origin}/t/{publishResult?.share_token || form.active_share_token}</code>
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-success"
                  onClick={() => navigator.clipboard.writeText(`${window.location.origin}/t/${publishResult?.share_token || form.active_share_token}`)}
                >
                  Copy Link
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={() => window.open(`/t/${publishResult?.share_token || form.active_share_token}`, "_blank")}
                >
                  Open Customer Website
                </button>
              </div>
            </div>
          )}

          <div className="saas-card p-3 d-flex justify-content-between align-items-center">
            <span className="small fw-semibold text-navy">Live Customer Website Preview</span>
            <div className="d-flex flex-wrap gap-2">
              <CustomSelect
                style={{ minWidth: 165 }}
                value={pdfPages}
                options={[
                  { value: "auto", label: "Auto Pages" },
                  { value: "1", label: "Single Page PDF" },
                  { value: "2", label: "Double Page PDF" },
                  { value: "3", label: "Triple Page PDF" },
                ]}
                onChange={(val) => setPdfPages(val as any)}
              />
              <button type="button" className="btn btn-outline-dark btn-sm" onClick={handleDownloadPDF}>
                <i className="bi bi-file-earmark-pdf me-1" /> Download PDF
              </button>
              <button type="button" className="btn btn-teal btn-sm px-3" onClick={handlePublish} disabled={publishing}>
                <i className="bi bi-send-check me-1" /> {publishing ? "Publishing..." : form.status === "PUBLISHED" ? "Republish & Update Link" : "Publish & Generate Share Link"}
              </button>
            </div>
          </div>

          {previewData && (
            <div className="border rounded-4 overflow-hidden shadow-sm">
              <CustomerItineraryView data={previewData} isPreview />
            </div>
          )}
        </div>
      )}

      {/* Navigation Footer */}
      <div className="d-flex justify-content-between mt-4">
        <button
          type="button"
          className="btn btn-outline-secondary"
          disabled={step === 0}
          onClick={() => setStep(step === 3 ? 1 : Math.max(0, step - 1))}
        >
          <i className="bi bi-arrow-left me-1" /> Previous
        </button>
        {step < STEPS.length - 1 && (
          <button type="button" className="btn btn-navy px-4" onClick={handleNext}>
            Next <i className="bi bi-arrow-right ms-1" />
          </button>
        )}
      </div>
      {showChipModal && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(15,23,42,0.5)", zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">
                  {editingChipIdx !== null ? "Edit Quick-Insert Chip" : "Add Quick-Insert Chip"}
                </h6>
                <button type="button" className="btn-close" onClick={() => setShowChipModal(false)} />
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label small fw-medium">Button Label</label>
                  <input className="form-control form-control-sm" value={chipLabel} onChange={(e) => setChipLabel(e.target.value)} placeholder="e.g. + Sightseeing" />
                </div>
                <div>
                  <label className="form-label small fw-medium">Inserted Text</label>
                  <textarea rows={3} className="form-control form-control-sm" value={chipText} onChange={(e) => setChipText(e.target.value)} placeholder="e.g. > Sightseeing — Explore local attractions." />
                </div>
              </div>
              <div className="modal-footer">
                {editingChipIdx !== null && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm me-auto"
                    onClick={() => {
                      const next = scheduleChips.filter((_, idx) => idx !== editingChipIdx);
                      setScheduleChips(next);
                      localStorage.setItem("neo_custom_schedule_chips", JSON.stringify(next));
                      setShowChipModal(false);
                    }}
                  >
                    Delete
                  </button>
                )}
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowChipModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-navy btn-sm"
                  onClick={() => {
                    if (!chipLabel.trim() || !chipText.trim()) return;
                    const next = editingChipIdx !== null
                      ? scheduleChips.map((c, idx) => (idx === editingChipIdx ? { label: chipLabel.trim(), text: chipText } : c))
                      : [...scheduleChips, { label: chipLabel.trim(), text: chipText }];
                    setScheduleChips(next);
                    localStorage.setItem("neo_custom_schedule_chips", JSON.stringify(next));
                    setShowChipModal(false);
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showPlaceModal && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(15,23,42,0.5)", zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">Add Sightseeing Place</h6>
                <button type="button" className="btn-close" onClick={() => setShowPlaceModal(false)} />
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label small fw-medium">Destination</label>
                  <select className="form-select form-select-sm" value={newPlaceDestId} onChange={(e) => setNewPlaceDestId(Number(e.target.value))}>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label small fw-medium">Place Name</label>
                  <input className="form-control form-control-sm" value={newPlaceName} onChange={(e) => setNewPlaceName(e.target.value)} placeholder="e.g. Echo Point" autoFocus />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowPlaceModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-navy btn-sm"
                  disabled={savingPlace || !newPlaceName.trim() || !newPlaceDestId}
                  onClick={async () => {
                    setSavingPlace(true);
                    try {
                      const res = await api.post("/master/tourist-places/", { destination: newPlaceDestId, name: newPlaceName.trim(), is_active: true });
                      setTouristPlaces((prev) => [...prev, res.data]);
                      setShowPlaceModal(false);
                    } finally {
                      setSavingPlace(false);
                    }
                  }}
                >
                  {savingPlace ? "Saving..." : "Save Place"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showCoverPosModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{ background: "rgba(15,23,42,0.65)", zIndex: 1060 }}
          onMouseUp={() => setDraggingCartoon(false)}
        >
          <div className="bg-white rounded-3 shadow-lg p-3" style={{ width: 420, maxWidth: "95vw" }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold text-navy mb-0">Drag Image to Position on Page 1</h6>
              <button type="button" className="btn-close" onClick={() => setShowCoverPosModal(false)} />
            </div>
            <div
              className="position-relative rounded border overflow-hidden user-select-none"
              style={{
                height: 460,
                background: form.cover_image
                  ? `url(${form.cover_image}) center/cover no-repeat`
                  : "linear-gradient(135deg, #0F2342 0%, #1E3A8A 100%)",
                cursor: draggingCartoon ? "grabbing" : "default",
              }}
              onMouseMove={(e) => {
                if (!draggingCartoon) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(72, Math.round(((e.clientX - rect.left) / rect.width) * 100 - 12)));
                const y = Math.max(0, Math.min(75, Math.round(((e.clientY - rect.top) / rect.height) * 100 - 14)));
                setCartoonXY({ x, y });
              }}
            >
              <div
                onMouseDown={() => setDraggingCartoon(true)}
                style={{
                  position: "absolute",
                  left: `${cartoonXY.x}%`,
                  top: `${cartoonXY.y}%`,
                  cursor: "grab",
                  zIndex: 5,
                }}
              >
                <img
                  src="https://itinerary.vibhutravelhub.com/media/company/family_trip_cartoon.png"
                  alt="Drag me"
                  draggable={false}
                  style={{ height: 115, objectFit: "contain", pointerEvents: "none", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.4))" }}
                />
              </div>
            </div>
            <div className="d-flex justify-content-between align-items-center mt-2">
              <small className="text-muted">X: {cartoonXY.x}% &bull; Y: {cartoonXY.y}%</small>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setCartoonXY({ x: 35, y: 62 })}>Reset</button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary fw-semibold"
                  onClick={() => {
                    setShowCoverPosModal(false);
                    handlePreviewPDF();
                  }}
                >
                  Apply &amp; Preview PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} style={{ zIndex: 1070 }}>
          <div className="modal-dialog modal-xl modal-dialog-centered" style={{ height: "90vh" }}>
            <div className="modal-content h-100">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">
                  <i className="bi bi-file-earmark-pdf text-danger me-2" />
                  PDF Preview ({pdfPages === "auto" ? "Auto Pages" : `${pdfPages} Page`})
                </h6>
                <div className="d-flex align-items-center gap-2 ms-auto">
                  <button type="button" className="btn btn-navy btn-sm" onClick={handleDownloadPDF}>
                    <i className="bi bi-download me-1" /> Download PDF
                  </button>
                  <button type="button" className="btn-close m-0" onClick={closePdfPreview} />
                </div>
              </div>
              <div className="modal-body p-0 flex-grow-1">
                <iframe
                  src={pdfPreviewUrl}
                  title="PDF Preview"
                  className="w-100 h-100 border-0"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

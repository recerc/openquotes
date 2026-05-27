import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  DragDropVerticalIcon,
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  Delete02Icon,
  Edit02Icon,
  DeliveryTruck01Icon,
} from "@hugeicons/core-free-icons"
import {
  closestCenter,
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type DraggableSyntheticListeners,
} from "@dnd-kit/core"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useQuoteStore, computeTotals, lineSubtotal } from "@/lib/quote/store"
import { getCountry, formatMoney } from "@/lib/quote/data"
import type { LineItem } from "@/lib/quote/types"
import { Field, SectionHeading } from "./Field"
import { cn } from "@/lib/utils"

const CUSTOM_VALUE = "__custom__"
const ITEMS_LIST_ID = "quote-items"
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

type ItemAnimationContextValue = {
  registerItemNode: (id: string, node: HTMLDivElement | null) => void
}

const ItemAnimationContext =
  React.createContext<ItemAnimationContextValue | null>(null)

const pointerWithinMargin =
  (margin = 8): CollisionDetection =>
  ({ droppableContainers, pointerCoordinates }) => {
    if (!pointerCoordinates) return []

    const { x, y } = pointerCoordinates
    const hits = []

    for (const droppable of droppableContainers) {
      const rect = droppable.rect.current
      if (!rect) continue

      const inside =
        x >= rect.left - 200 &&
        x <= rect.right + 200 &&
        y >= rect.top - margin &&
        y <= rect.bottom + margin

      if (inside) hits.push({ id: droppable.id })
    }

    return hits
  }

const forgivingPointerHit: CollisionDetection = (args) => {
  const hits = pointerWithinMargin(12)(args)
  return hits.length ? hits : closestCenter(args)
}

export function ItemsSection() {
  const items = useQuoteStore((s) => s.items)
  const countryCode = useQuoteStore((s) => s.countryCode)
  const currencyCode = useQuoteStore((s) => s.currencyCode)
  const addItem = useQuoteStore((s) => s.addItem)
  const addShipping = useQuoteStore((s) => s.addShipping)
  const reorderItem = useQuoteStore((s) => s.reorderItem)

  const country = getCountry(countryCode)
  const totals = computeTotals(items)

  const [editingId, setEditingId] = React.useState<string | null>(null)

  const handleAddItem = () => {
    const id = addItem()
    setEditingId(id)
  }
  const handleAddShipping = () => {
    const id = addShipping()
    setEditingId(id)
  }

  const hasShipping = items.some((i) => i.kind === "shipping")
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [overlayWidth, setOverlayWidth] = React.useState<number | null>(null)

  const activeItem = activeId
    ? items.find((item) => item.id === activeId)
    : null

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
    setOverlayWidth(event.active.rect.current.initial?.width ?? null)
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    setOverlayWidth(null)

    const sourceIndex = event.active.data.current?.index as number | undefined
    const destinationIndex = event.over?.data.current?.index as
      | number
      | undefined

    if (
      sourceIndex === undefined ||
      destinationIndex === undefined ||
      sourceIndex === destinationIndex
    ) {
      return
    }

    let nextIndex = destinationIndex
    if (sourceIndex < destinationIndex) {
      nextIndex -= 1
    }

    reorderItem(String(event.active.id), nextIndex)
  }

  function handleDragCancel() {
    setActiveId(null)
    setOverlayWidth(null)
  }

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading
        title="Line items"
        description="Add what you're quoting for."
      />

      {items.length === 0 ? (
        <button
          type="button"
          onClick={handleAddItem}
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-card px-4 py-8 text-sm text-muted-foreground hover:border-foreground/30 hover:text-foreground"
        >
          <HugeiconsIcon icon={Add01Icon} className="size-4" />
          Add your first item
        </button>
      ) : (
        <SortableItemList
          items={items}
          activeItem={activeItem}
          overlayWidth={overlayWidth}
          currencyCode={currencyCode}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          {items.map((item, index) => (
            <SortableItemShell
              key={item.id}
              item={item}
              index={index}
              disabled={editingId === item.id}
            >
              {(listeners) =>
                editingId === item.id ? (
                  <ItemEditor
                    item={item}
                    country={country}
                    currencyCode={currencyCode}
                    onDone={() => setEditingId(null)}
                    onSaveAndAdd={() => {
                      setEditingId(null)
                      if (item.kind === "shipping") handleAddItem()
                      else handleAddItem()
                    }}
                  />
                ) : (
                  <ItemRow
                    item={item}
                    currencyCode={currencyCode}
                    onEdit={() => setEditingId(item.id)}
                    dragListeners={listeners}
                  />
                )
              }
            </SortableItemShell>
          ))}
        </SortableItemList>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
        >
          <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
          Add item
        </button>
        {hasShipping ? null : (
          <button
            type="button"
            onClick={handleAddShipping}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
          >
            <HugeiconsIcon icon={DeliveryTruck01Icon} className="size-3.5" />
            Add shipping
          </button>
        )}
      </div>

      {items.length > 0 ? (
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex flex-col gap-1.5 text-sm">
            <Row
              label="Subtotal"
              value={formatMoney(totals.subtotal, currencyCode)}
            />
            <Row
              label={country.taxLabel}
              value={formatMoney(totals.tax, currencyCode)}
            />
            <div className="my-1 h-px bg-border" />
            <Row
              label="Total"
              value={formatMoney(totals.total, currencyCode)}
              strong
              suffix={currencyCode}
            />
          </div>
        </div>
      ) : null}
    </section>
  )
}

function SortableItemList({
  items,
  activeItem,
  overlayWidth,
  currencyCode,
  onDragStart,
  onDragEnd,
  onDragCancel,
  children,
}: {
  items: LineItem[]
  activeItem: LineItem | null | undefined
  overlayWidth: number | null
  currencyCode: string
  onDragStart: (event: DragStartEvent) => void
  onDragEnd: (event: DragEndEvent) => void
  onDragCancel: () => void
  children: React.ReactNode
}) {
  const sensors = useSensors(useSensor(PointerSensor))
  const itemNodesRef = React.useRef(new Map<string, HTMLDivElement>())
  const previousRectsRef = React.useRef(new Map<string, DOMRect>())
  const animationsRef = React.useRef(new Map<string, Animation>())
  const orderKey = items.map((item) => item.id).join("|")

  const registerItemNode = React.useCallback(
    (id: string, node: HTMLDivElement | null) => {
      if (node) {
        itemNodesRef.current.set(id, node)
        return
      }

      itemNodesRef.current.delete(id)
      previousRectsRef.current.delete(id)
      animationsRef.current.get(id)?.cancel()
      animationsRef.current.delete(id)
    },
    []
  )

  useIsomorphicLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>()
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    for (const [id, node] of itemNodesRef.current) {
      const nextRect = node.getBoundingClientRect()
      const previousRect = previousRectsRef.current.get(id)
      nextRects.set(id, nextRect)

      if (!previousRect || reduceMotion) continue

      const deltaX = previousRect.left - nextRect.left
      const deltaY = previousRect.top - nextRect.top

      if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) continue

      animationsRef.current.get(id)?.cancel()
      const animation = node.animate(
        [
          { transform: `translate(${deltaX}px, ${deltaY}px)` },
          { transform: "translate(0, 0)" },
        ],
        {
          duration: 180,
          easing: "cubic-bezier(0.2, 0, 0, 1)",
        }
      )

      animationsRef.current.set(id, animation)
      animation.addEventListener(
        "finish",
        () => {
          if (animationsRef.current.get(id) === animation) {
            animationsRef.current.delete(id)
          }
        },
        { once: true }
      )
    }

    previousRectsRef.current = nextRects
  }, [orderKey])

  React.useEffect(() => {
    const animations = animationsRef.current

    return () => {
      for (const animation of animations.values()) {
        animation.cancel()
      }
      animations.clear()
    }
  }, [])

  const animationContext = React.useMemo(
    () => ({ registerItemNode }),
    [registerItemNode]
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={forgivingPointerHit}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <ItemAnimationContext.Provider value={animationContext}>
        <div className="flex flex-col">
          {React.Children.toArray(children).map((child, index) => (
            <React.Fragment key={(items[index]?.id ?? index) + "-slot"}>
              <DropGap index={index} />
              {child}
            </React.Fragment>
          ))}
          <DropGap index={items.length} />
        </div>
      </ItemAnimationContext.Provider>
      <DragOverlay dropAnimation={null}>
        {activeItem ? (
          <ItemRowOverlay
            item={activeItem}
            currencyCode={currencyCode}
            width={overlayWidth}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function ItemRowOverlay({
  item,
  currencyCode,
  width,
}: {
  item: LineItem
  currencyCode: string
  width: number | null
}) {
  return (
    <div
      className="pointer-events-none flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 opacity-95 shadow-lg"
      style={width ? { width } : undefined}
    >
      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground">
        <HugeiconsIcon icon={DragDropVerticalIcon} className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <ItemSummary item={item} currencyCode={currencyCode} />
        <span
          aria-hidden
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground"
        >
          <HugeiconsIcon icon={Edit02Icon} className="size-3.5" />
        </span>
      </div>
      <span
        aria-hidden
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0"
      >
        <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
      </span>
    </div>
  )
}

function DropGap({ index }: { index: number }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${ITEMS_LIST_ID}-gap-${index}`,
    data: { listId: ITEMS_LIST_ID, index },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "h-2 rounded transition-colors",
        isOver ? "bg-primary" : "bg-transparent"
      )}
    />
  )
}

function SortableItemShell({
  item,
  index,
  disabled,
  children,
}: {
  item: LineItem
  index: number
  disabled?: boolean
  children: (
    listeners: DraggableSyntheticListeners | undefined
  ) => React.ReactNode
}) {
  const animationContext = React.useContext(ItemAnimationContext)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.id,
    disabled,
    data: { listId: ITEMS_LIST_ID, index },
  })

  const setItemNodeRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node)
      animationContext?.registerItemNode(item.id, node)
    },
    [animationContext, item.id, setNodeRef]
  )

  return (
    <div
      ref={setItemNodeRef}
      {...attributes}
      className={cn("relative", isDragging && "opacity-40")}
    >
      {children(listeners)}
    </div>
  )
}

function ItemRow({
  item,
  currencyCode,
  onEdit,
  dragListeners,
}: {
  item: LineItem
  currencyCode: string
  onEdit: () => void
  dragListeners?: DraggableSyntheticListeners
}) {
  const removeItem = useQuoteStore((s) => s.removeItem)

  return (
    <div className="group flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/20">
      <button
        type="button"
        aria-label="Drag line"
        {...dragListeners}
        className="inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing"
      >
        <HugeiconsIcon icon={DragDropVerticalIcon} className="size-4" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <ItemSummary item={item} currencyCode={currencyCode} />
        <span
          aria-hidden
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground"
        >
          <HugeiconsIcon icon={Edit02Icon} className="size-3.5" />
        </span>
      </button>
      <button
        type="button"
        aria-label="Remove line"
        onClick={() => removeItem(item.id)}
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-destructive focus-visible:opacity-100"
      >
        <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
      </button>
    </div>
  )
}

function ItemSummary({
  item,
  currencyCode,
}: {
  item: LineItem
  currencyCode: string
}) {
  const subtotal = lineSubtotal(item)
  const isShipping = item.kind === "shipping"

  return (
    <>
      <div
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md",
          isShipping
            ? "bg-primary/10 text-primary"
            : "bg-muted text-muted-foreground"
        )}
      >
        {isShipping ? (
          <HugeiconsIcon icon={DeliveryTruck01Icon} className="size-4" />
        ) : (
          <span className="text-xs font-medium">{item.quantity || 1}×</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">
          {item.name || (isShipping ? "Shipping" : "Untitled item")}
        </div>
        {item.description ? (
          <div className="truncate text-xs text-muted-foreground">
            {item.description}
          </div>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <div className="text-sm font-medium tabular-nums">
          {formatMoney(subtotal, currencyCode)}
        </div>
        {item.taxRate ? (
          <div className="text-[10px] text-muted-foreground">
            +{item.taxRate}% tax
          </div>
        ) : null}
      </div>
    </>
  )
}

function ItemEditor({
  item,
  country,
  currencyCode,
  onDone,
  onSaveAndAdd,
}: {
  item: LineItem
  country: ReturnType<typeof getCountry>
  currencyCode: string
  onDone: () => void
  onSaveAndAdd: () => void
}) {
  const updateItem = useQuoteStore((s) => s.updateItem)
  const removeItem = useQuoteStore((s) => s.removeItem)
  const isShipping = item.kind === "shipping"
  const [optionsOpen, setOptionsOpen] = React.useState(
    Boolean(item.description) ||
      Boolean(item.originalUnitPrice) ||
      item.taxRateOverridden ||
      (item.unitsPerPrice && item.unitsPerPrice !== 1) ||
      (item.unit && item.unit !== "unit" && item.unit !== "shipment")
  )

  const subtotal = lineSubtotal(item)
  const preset = country.taxPresets.find((p) => p.rate === item.taxRate)
  const taxSelectValue =
    !item.taxRateOverridden && preset ? String(preset.rate) : CUSTOM_VALUE

  const containerRef = React.useRef<HTMLDivElement>(null)

  function onKeyDown(e: React.KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault()
      onDone()
    }
    if (e.key === "Escape") {
      e.preventDefault()
      onDone()
    }
  }

  function onCancel() {
    if (!item.name && !item.description && !item.unitPrice) {
      removeItem(item.id)
    }
    onDone()
  }

  function onDelete() {
    removeItem(item.id)
    onDone()
  }

  return (
    <div
      ref={containerRef}
      onKeyDown={onKeyDown}
      className="rounded-xl border border-border bg-card p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isShipping ? (
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <HugeiconsIcon icon={DeliveryTruck01Icon} className="size-4" />
            </div>
          ) : null}
          <h3 className="text-sm font-semibold">
            {isShipping ? "Shipping" : "Item details"}
          </h3>
        </div>
        <div className="text-xs text-muted-foreground tabular-nums">
          {formatMoney(item.unitPrice || 0, currencyCode)}
          <span className="mx-1">×</span>
          {item.quantity || 0}
          <span className="mx-1">=</span>
          <span className="font-medium text-foreground">
            {formatMoney(subtotal, currencyCode)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <Field label={isShipping ? "Label" : "Item"} className="sm:col-span-9">
          <Input
            autoFocus
            placeholder={isShipping ? "Shipping" : "What are you quoting?"}
            value={item.name}
            onChange={(e) => updateItem(item.id, { name: e.target.value })}
          />
        </Field>
        <Field label="Qty" className="sm:col-span-3">
          <Input
            type="number"
            min={0}
            step="1"
            inputMode="numeric"
            value={item.quantity}
            onChange={(e) =>
              updateItem(item.id, { quantity: Number(e.target.value) })
            }
          />
        </Field>
        <Field label={`Price (${currencyCode})`} className="sm:col-span-6">
          <Input
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            value={item.unitPrice}
            onChange={(e) =>
              updateItem(item.id, { unitPrice: Number(e.target.value) })
            }
          />
        </Field>
        <Field label="Per" className="sm:col-span-3">
          <Input
            type="number"
            min={1}
            step="1"
            inputMode="numeric"
            value={item.unitsPerPrice}
            onChange={(e) =>
              updateItem(item.id, {
                unitsPerPrice: Number(e.target.value) || 1,
              })
            }
          />
        </Field>
        <Field label="Unit" className="sm:col-span-3">
          <Input
            placeholder="unit"
            value={item.unit}
            onChange={(e) => updateItem(item.id, { unit: e.target.value })}
          />
        </Field>
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setOptionsOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
        >
          Item options
          <HugeiconsIcon
            icon={optionsOpen ? ArrowUp01Icon : ArrowDown01Icon}
            className="size-3.5"
          />
        </button>

        {optionsOpen ? (
          <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-12">
            <Field
              label="Description"
              className="sm:col-span-12"
              hint="Optional."
            >
              <Textarea
                rows={2}
                placeholder="Details, scope, deliverables…"
                value={item.description}
                onChange={(e) =>
                  updateItem(item.id, { description: e.target.value })
                }
              />
            </Field>
            <Field label="Original price" className="sm:col-span-3">
              <Input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={item.originalUnitPrice ?? ""}
                onChange={(e) => {
                  const value = e.target.value
                  updateItem(item.id, {
                    originalUnitPrice: value ? Number(value) : undefined,
                    discountPct: 0,
                  })
                }}
              />
            </Field>
            <Field
              label={`${country.taxLabel} preset`}
              className="sm:col-span-5"
              hint={
                item.taxRateOverridden
                  ? "Custom — overrides country default."
                  : undefined
              }
            >
              <NativeSelect
                value={taxSelectValue}
                onChange={(e) => {
                  const v = e.target.value
                  if (v === CUSTOM_VALUE) {
                    updateItem(item.id, { taxRateOverridden: true })
                    return
                  }
                  updateItem(item.id, {
                    taxRate: Number(v),
                    taxRateOverridden: false,
                  })
                }}
              >
                {country.taxPresets.map((p) => (
                  <option key={p.label} value={String(p.rate)}>
                    {p.label}
                  </option>
                ))}
                <option value={CUSTOM_VALUE}>Custom…</option>
              </NativeSelect>
            </Field>
            <Field label="Tax %" className="sm:col-span-4">
              <Input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={item.taxRate}
                onChange={(e) =>
                  updateItem(item.id, {
                    taxRate: Number(e.target.value),
                    taxRateOverridden: true,
                  })
                }
              />
            </Field>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-primary hover:text-primary/80"
          >
            Cancel
          </button>
          <Button
            variant="destructive"
            size="sm"
            type="button"
            onClick={onDelete}
          >
            <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
            Delete line
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            type="button"
            onClick={onSaveAndAdd}
          >
            Save and add another
          </Button>
          <Button variant="default" size="sm" type="button" onClick={onDone}>
            Save
            <span className="ml-1 hidden items-center gap-0.5 rounded bg-primary-foreground/20 px-1 text-[10px] sm:inline-flex">
              ⌘↵
            </span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function Row({
  label,
  value,
  suffix,
  strong,
}: {
  label: string
  value: string
  suffix?: string
  strong?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={strong ? "font-semibold" : "text-muted-foreground"}>
        {label}
      </span>
      <span className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>
        {value}
        {suffix ? (
          <span className="ml-1 text-xs text-muted-foreground">{suffix}</span>
        ) : null}
      </span>
    </div>
  )
}

import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import useAuth from '../hooks/useAuth'

export const CartContext = createContext(null)

export function CartProvider({ children }) {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [prescriptionId, setPrescriptionId] = useState(null)

  useEffect(() => {
    setItems([])
    setPrescriptionId(null)
  }, [user?.id])

  const addItem = useCallback((medicine, quantity) => {
    setItems((current) => {
      const existing = current.find(
        (item) => item.medicineId === Number(medicine.id),
      )

      if (existing) {
        return current.map((item) =>
          item.medicineId === Number(medicine.id)
            ? {
                ...item,
                name: medicine.name,
                category: medicine.category,
                price: Number(medicine.price),
                stock: Number(medicine.stock),
                expiryDate: medicine.expiryDate,
                qty: Math.min(Number(medicine.stock), item.qty + quantity),
              }
            : item,
        )
      }

      return [
        ...current,
        {
          medicineId: Number(medicine.id),
          name: medicine.name,
          category: medicine.category,
          price: Number(medicine.price),
          stock: Number(medicine.stock),
          expiryDate: medicine.expiryDate,
          qty: quantity,
        },
      ]
    })
  }, [])

  const updateQuantity = useCallback((medicineId, quantity) => {
    setItems((current) =>
      current.map((item) =>
        item.medicineId === Number(medicineId)
          ? {
              ...item,
              qty: Math.max(1, Math.min(item.stock, Number(quantity) || 1)),
            }
          : item,
      ),
    )
  }, [])

  const removeItem = useCallback((medicineId) => {
    setItems((current) =>
      current.filter((item) => item.medicineId !== Number(medicineId)),
    )
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
    setPrescriptionId(null)
  }, [])

  const itemCount = items.reduce((total, item) => total + item.qty, 0)
  const totalCents = items.reduce(
    (total, item) => total + Math.round(item.price * 100) * item.qty,
    0,
  )

  const value = useMemo(
    () => ({
      items,
      itemCount,
      totalCents,
      prescriptionId,
      setPrescriptionId,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      totalCents,
      prescriptionId,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

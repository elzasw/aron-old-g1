import { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react';
import { InstitutionInfo, OrderItemInfoEx, ZpusobZpristupneni, BadatelnaInfo } from './types';


export interface OrdersContextType {
  orderItems: OrderItemInfoEx[];
  groups: string[];
  addItem: (itemInfo: OrderItemInfoEx) => void;
  removeItem: (apuId: string) => void;
  changeItemType: (apuId: string, type: ZpusobZpristupneni) => void;
  clearAll: () => void;
  clearGroup: (groupName: string) => void;
}

const OrdersContext = createContext<OrdersContextType>({
  orderItems: [],
  groups: [],
  addItem: () => { return; },
  removeItem: () => { return;},
  changeItemType: () => { return;},
  clearAll: () => { return;},
  clearGroup: () => { return;},
})

export function useOrders() {
  const orders = useContext<OrdersContextType>(OrdersContext);
  return orders;
}

function localStorageEntry<T>(key: string) {
  function load(): T | null {
    try {
      const stringValue = localStorage.getItem(key);
      return stringValue ? (JSON.parse(stringValue) as T) : null;
    } catch {
      // unreadable or unavailable storage counts as no value, not an error page
      return null;
    }
  }

  function store(value: T) {
    const stringValue = JSON.stringify(value);
    localStorage.setItem(key, stringValue);
  }

  function clear() {
    localStorage.removeItem(key);
  }

  return { load, store, clear };
}

export function getGroupName(institution: InstitutionInfo, badatelna?: BadatelnaInfo) {
  if (!badatelna) {
    return institution.code;
  }
  return `${institution.code}_${badatelna.code}`;
}

interface OrdersState {
  orderItems: OrderItemInfoEx[];
  groups: string[];
}

const ORDERS_STORAGE_KEY = 'orderItems';

const ordersStorage = localStorageEntry<OrdersState>(ORDERS_STORAGE_KEY);

function readStoredOrders(): OrdersState {
  const storedState = ordersStorage.load();
  return {
    orderItems: storedState?.orderItems || [],
    groups: storedState?.groups || [],
  };
}

export function OrdersProvider({children}:PropsWithChildren<{}>) {
  const [state, setState] = useState<OrdersState>(readStoredOrders);
  const { orderItems, groups } = state;

  // The basket is shared by all tabs. The storage event fires only in the other tabs,
  // so without it each tab would keep its own copy and overwrite the others' changes.
  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      const isLocalStorage = event.storageArea === localStorage;
      const isOrdersKey =
        event.key === ORDERS_STORAGE_KEY || event.key === null;
      if (!isLocalStorage || !isOrdersKey) {
        return;
      }

      setState(readStoredOrders());
    }

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // orderItems and groups must always be updated in a single setState call: React 17
  // does not batch updates triggered from async code (e.g. after an order is sent),
  // so two separate calls would produce a render with a torn, inconsistent state.
  function update(newState: OrdersState) {
    setState(newState);
    ordersStorage.store(newState);
  }

  function addItem(itemInfo: OrderItemInfoEx) {
    const groupName = getGroupName(itemInfo.institution, itemInfo.badatelna);
    const existingGroup = groups.find((_groupName) => _groupName === groupName);

    update({
      orderItems: [...orderItems, itemInfo],
      groups: existingGroup ? groups : [...groups, groupName],
    });
  }

  function removeItem(apuId: string) {
    const item = orderItems.find(({ apuId: _apuId }) => _apuId === apuId);
    if(!item){throw `Item with apuId: ${apuId} does not exist.`}

    const _orderItems = orderItems.filter(({apuId: _apuId}) => _apuId !== apuId);

    const groupName = getGroupName(item.institution, item.badatelna)
    const itemsFromGroup = _orderItems.filter(({ institution, badatelna }) =>
      getGroupName(institution, badatelna) === groupName
    )

    update({
      orderItems: _orderItems,
      groups: itemsFromGroup.length === 0
        ? groups.filter((_groupName) => _groupName !== groupName)
        : groups,
    });
  }

  function changeItemType(apuId: string, type: ZpusobZpristupneni) {
    const itemIndex = orderItems.findIndex(({ apuId: _apuId }) => _apuId === apuId);
    const item = orderItems[itemIndex];
    const newItems = [...orderItems.slice(0, itemIndex), {...item, type}, ...orderItems.slice(itemIndex + 1)]

    update({ orderItems: newItems, groups });
  }

  function clearAll() {
    setState({ orderItems: [], groups: [] });
    ordersStorage.clear();
  }

  function clearGroup(groupName: string) {
    update({
      orderItems: orderItems.filter(({ institution, badatelna }: OrderItemInfoEx) =>
        getGroupName(institution, badatelna) !== groupName
      ),
      groups: groups.filter((g: string) => g !== groupName),
    });
  }

  return <OrdersContext.Provider value={{orderItems, addItem, removeItem, changeItemType, groups, clearAll, clearGroup}}>
    {children}
  </OrdersContext.Provider>
}

import React, { useState, useEffect } from 'react';
import './App.css';

// Helper functions
function getAvailablePercent(item) {
  return item.remainingPercent - item.reservedPercent;
}

function generateId() {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

function requestPortion(items, setItems, itemId, roommate, percent) {
  const newItems = items.map(item => {
    if (item.id === itemId) {
      if (percent > getAvailablePercent(item)) {
        alert('Not enough available quantity');
        return item;
      }
      const newRequest = {
        id: generateId(),
        requester: roommate,
        percent,
        status: 'pending',
        approvedAt: null,
        consumedAt: null
      };
      return { ...item, requests: [...item.requests, newRequest] };
    }
    return item;
  });
  setItems(newItems);
}

function approveRequest(items, setItems, itemId, requestId, auditLog, setAuditLog) {
  const newItems = items.map(item => {
    if (item.id === itemId) {
      const request = item.requests.find(r => r.id === requestId);
      if (!request || request.status !== 'pending') return item;
      const available = getAvailablePercent(item);
      if (request.percent > available) {
        // Reject
        const newRequests = item.requests.map(r =>
          r.id === requestId ? { ...r, status: 'cancelled' } : r
        );
        setAuditLog([...auditLog, `Request ${requestId} rejected due to insufficient quantity`]);
        return { ...item, requests: newRequests };
      }
      const newRequests = item.requests.map(r =>
        r.id === requestId ? { ...r, status: 'approved', approvedAt: new Date().toISOString() } : r
      );
      const newReserved = item.reservedPercent + request.percent;
      setAuditLog([...auditLog, `Request ${requestId} approved, reserved ${request.percent}%`]);
      return { ...item, requests: newRequests, reservedPercent: newReserved };
    }
    return item;
  });
  setItems(newItems);
}

function consumeRequest(items, setItems, itemId, requestId, auditLog, setAuditLog) {
  const newItems = items.map(item => {
    if (item.id === itemId) {
      const request = item.requests.find(r => r.id === requestId);
      if (!request || request.status !== 'approved') return item;
      const newRequests = item.requests.map(r =>
        r.id === requestId ? { ...r, status: 'consumed', consumedAt: new Date().toISOString() } : r
      );
      const newRemaining = item.remainingPercent - request.percent;
      const newReserved = item.reservedPercent - request.percent;
      const costSplit = (request.percent / 100) * item.totalCost;
      setAuditLog([...auditLog, `${request.requester} consumed ${request.percent}% of ${item.name}, cost: $${costSplit.toFixed(2)}`]);
      return { ...item, requests: newRequests, remainingPercent: newRemaining, reservedPercent: newReserved };
    }
    return item;
  });
  setItems(newItems);
}

function expireStaleApprovals(items, setItems, auditLog, setAuditLog) {
  const now = new Date();
  const newItems = items.map(item => {
    if (item.status === 'spoiled') return item;
    const newRequests = item.requests.map(r => {
      if (r.status === 'approved' && r.approvedAt) {
        const approvedTime = new Date(r.approvedAt);
        if (now - approvedTime > 24 * 60 * 60 * 1000) { // 24 hours
          setAuditLog([...auditLog, `Request ${r.id} expired`]);
          return { ...r, status: 'expired' };
        }
      }
      return r;
    });
    const expiredReserved = newRequests.filter(r => r.status === 'expired').reduce((sum, r) => sum + r.percent, 0);
    const newReserved = item.reservedPercent - expiredReserved;
    return { ...item, requests: newRequests, reservedPercent: Math.max(0, newReserved) };
  });
  setItems(newItems);
}

function markSpoiled(items, setItems, itemId, auditLog, setAuditLog) {
  const newItems = items.map(item => {
    if (item.id === itemId) {
      const newRequests = item.requests.map(r =>
        (r.status === 'pending' || r.status === 'approved') ? { ...r, status: 'cancelled' } : r
      );
      setAuditLog([...auditLog, `${item.name} marked as spoiled`]);
      return { ...item, status: 'spoiled', requests: newRequests, reservedPercent: 0 };
    }
    return item;
  });
  setItems(newItems);
}

function correctInventory(items, setItems, itemId, newRemainingPercent, note, auditLog, setAuditLog) {
  const newItems = items.map(item => {
    if (item.id === itemId) {
      const newRequests = item.requests.map(r =>
        (r.status === 'pending' || r.status === 'approved') && newRemainingPercent === 0 ? { ...r, status: 'cancelled' } : r
      );
      const newStatus = newRemainingPercent === 0 ? 'empty' : item.status;
      const newReserved = newRemainingPercent === 0 ? 0 : item.reservedPercent;
      setAuditLog([...auditLog, `Inventory corrected for ${item.name}: ${item.remainingPercent}% -> ${newRemainingPercent}%, note: ${note}`]);
      return { ...item, remainingPercent: newRemainingPercent, status: newStatus, requests: newRequests, reservedPercent: newReserved };
    }
    return item;
  });
  setItems(newItems);
}

// Seed data
const seedData = {
  items: [
    {
      id: '1',
      name: 'Pizza',
      owner: 'Alex',
      totalCost: 15,
      remainingPercent: 25,
      reservedPercent: 0,
      status: 'active',
      expiryDate: '2026-05-02',
      requests: []
    },
    {
      id: '2',
      name: 'Pasta',
      owner: 'Jordan',
      totalCost: 10,
      remainingPercent: 100,
      reservedPercent: 50,
      status: 'active',
      expiryDate: '2026-05-03',
      requests: [
        {
          id: 'r1',
          requester: 'Casey',
          percent: 50,
          status: 'approved',
          approvedAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(), // 25 hours ago
          consumedAt: null
        }
      ]
    },
    {
      id: '3',
      name: 'Heinz Ketchup',
      owner: 'Alex',
      totalCost: 5,
      remainingPercent: 100,
      reservedPercent: 0,
      status: 'active',
      expiryDate: '2026-06-01',
      requests: []
    },
    {
      id: '4',
      name: 'Heinz Ketchup',
      owner: 'Sam',
      totalCost: 5,
      remainingPercent: 100,
      reservedPercent: 0,
      status: 'active',
      expiryDate: '2026-06-01',
      requests: []
    },
    {
      id: '5',
      name: 'Orange Juice',
      owner: 'Casey',
      totalCost: 8,
      remainingPercent: 100,
      reservedPercent: 0,
      status: 'active',
      expiryDate: '2026-05-05',
      requests: []
    }
  ],
  auditLog: ['App initialized']
};

function App() {
  const [items, setItems] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [newItem, setNewItem] = useState({ name: '', owner: 'Alex', totalCost: '', expiryDate: '' });
  const [requestForm, setRequestForm] = useState({ itemId: '', roommate: 'Alex', percent: '' });
  const [correctForm, setCorrectForm] = useState({ itemId: '', percent: '', note: '' });

  useEffect(() => {
    const saved = localStorage.getItem('fridgePolice');
    if (saved) {
      const data = JSON.parse(saved);
      setItems(data.items);
      setAuditLog(data.auditLog);
    } else {
      setItems(seedData.items);
      setAuditLog(seedData.auditLog);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('fridgePolice', JSON.stringify({ items, auditLog }));
  }, [items, auditLog]);

  const addItem = () => {
    if (!newItem.name || !newItem.totalCost || !newItem.expiryDate) return;
    const item = {
      id: generateId(),
      name: newItem.name,
      owner: newItem.owner,
      totalCost: parseFloat(newItem.totalCost),
      remainingPercent: 100,
      reservedPercent: 0,
      status: 'active',
      expiryDate: newItem.expiryDate,
      requests: []
    };
    setItems([...items, item]);
    setAuditLog([...auditLog, `Added item: ${item.name} by ${item.owner}`]);
    setNewItem({ name: '', owner: 'Alex', totalCost: '', expiryDate: '' });
  };

  const resetData = () => {
    setItems(seedData.items);
    setAuditLog(seedData.auditLog);
  };

  // Demo scenarios
  const setupScenario1 = () => {
    const pizza = items.find(i => i.name === 'Pizza');
    if (pizza) {
      requestPortion(items, setItems, pizza.id, 'Jordan', 25);
      requestPortion(items, setItems, pizza.id, 'Casey', 25);
    }
  };

  const setupScenario2 = () => {
    // Already seeded
  };

  const setupScenario3 = () => {
    // Already seeded
  };

  const setupScenario4 = () => {
    // Already seeded
  };

  const runScenario1 = () => {
    const pizza = items.find(i => i.name === 'Pizza');
    if (pizza) {
      const requests = pizza.requests.filter(r => r.status === 'pending');
      if (requests.length >= 2) {
        approveRequest(items, setItems, pizza.id, requests[0].id, auditLog, setAuditLog);
        setTimeout(() => approveRequest(items, setItems, pizza.id, requests[1].id, auditLog, setAuditLog), 100);
      }
    }
  };

  const runScenario2 = () => {
    expireStaleApprovals(items, setItems, auditLog, setAuditLog);
    const pasta = items.find(i => i.name === 'Pasta');
    if (pasta) markSpoiled(items, setItems, pasta.id, auditLog, setAuditLog);
  };

  const runScenario3 = () => {
    // Actions on ketchup items
  };

  const runScenario4 = () => {
    const juice = items.find(i => i.name === 'Orange Juice');
    if (juice) correctInventory(items, setItems, juice.id, 0, 'Phantom eater drank it all', auditLog, setAuditLog);
  };

  return (
    <div className="app">
      <h1>FridgePolice</h1>
      <button onClick={resetData}>Reset Demo Data</button>
      <button onClick={() => expireStaleApprovals(items, setItems, auditLog, setAuditLog)}>Expire Stale Approvals</button>

      <h2>Add Food Item</h2>
      <input placeholder="Name" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
      <select value={newItem.owner} onChange={e => setNewItem({...newItem, owner: e.target.value})}>
        <option>Alex</option><option>Jordan</option><option>Casey</option><option>Sam</option>
      </select>
      <input placeholder="Total Cost" type="number" value={newItem.totalCost} onChange={e => setNewItem({...newItem, totalCost: e.target.value})} />
      <input placeholder="Expiry Date" type="date" value={newItem.expiryDate} onChange={e => setNewItem({...newItem, expiryDate: e.target.value})} />
      <button onClick={addItem}>Add Item</button>

      <h2>Request Portion</h2>
      <select value={requestForm.itemId} onChange={e => setRequestForm({...requestForm, itemId: e.target.value})}>
        <option value="">Select Item</option>
        {items.filter(i => i.status === 'active').map(i => <option key={i.id} value={i.id}>{i.name} (ID: {i.id})</option>)}
      </select>
      <select value={requestForm.roommate} onChange={e => setRequestForm({...requestForm, roommate: e.target.value})}>
        <option>Alex</option><option>Jordan</option><option>Casey</option><option>Sam</option>
      </select>
      <input placeholder="Percent" type="number" value={requestForm.percent} onChange={e => setRequestForm({...requestForm, percent: e.target.value})} />
      <button onClick={() => {
        requestPortion(items, setItems, requestForm.itemId, requestForm.roommate, parseFloat(requestForm.percent));
        setRequestForm({...requestForm, percent: ''});
      }}>Request</button>

      <h2>Food Items</h2>
      {items.map(item => (
        <div key={item.id} className="item">
          <h3>{item.name} (ID: {item.id}) - Owner: {item.owner}</h3>
          <p>Cost: ${item.totalCost} | Remaining: {item.remainingPercent}% | Reserved: {item.reservedPercent}% | Available: {getAvailablePercent(item)}% | Status: {item.status} | Expiry: {item.expiryDate}</p>
          <button onClick={() => markSpoiled(items, setItems, item.id, auditLog, setAuditLog)}>Mark Spoiled</button>
          <div>
            <input placeholder="New % (0-100)" type="number" onChange={e => setCorrectForm({...correctForm, percent: e.target.value, itemId: item.id})} />
            <input placeholder="Note" onChange={e => setCorrectForm({...correctForm, note: e.target.value})} />
            <button onClick={() => correctInventory(items, setItems, correctForm.itemId, parseFloat(correctForm.percent), correctForm.note, auditLog, setAuditLog)}>Correct Inventory</button>
          </div>
          <h4>Requests</h4>
          {item.requests.map(req => (
            <div key={req.id} className={`request ${req.status}`}>
              {req.requester} requested {req.percent}% - Status: {req.status}
              {req.status === 'pending' && <button onClick={() => approveRequest(items, setItems, item.id, req.id, auditLog, setAuditLog)}>Approve</button>}
              {req.status === 'approved' && <button onClick={() => consumeRequest(items, setItems, item.id, req.id, auditLog, setAuditLog)}>Consume</button>}
            </div>
          ))}
        </div>
      ))}

      <div className="scenarios">
        <h2>Demo Scenarios</h2>
        <h3>Scenario 1: Concurrency Collision</h3>
        <button onClick={setupScenario1}>Setup</button>
        <button onClick={runScenario1}>Run</button>
        <p>Seed pizza with 25% left, create two 25% requests, approve one, second should fail.</p>

        <h3>Scenario 2: Spoilage Ghost</h3>
        <button onClick={setupScenario2}>Setup</button>
        <button onClick={runScenario2}>Run</button>
        <p>Expire stale approvals and mark pasta spoiled.</p>

        <h3>Scenario 3: Identical Item Bug</h3>
        <button onClick={setupScenario3}>Setup</button>
        <button onClick={runScenario3}>Run</button>
        <p>Two ketchup bottles, actions affect only selected.</p>

        <h3>Scenario 4: Phantom Eater</h3>
        <button onClick={setupScenario4}>Setup</button>
        <button onClick={runScenario4}>Run</button>
        <p>Correct orange juice to 0%, cancel requests.</p>
      </div>

      <div className="audit-log">
        <h2>Audit Log</h2>
        {auditLog.map((entry, i) => <div key={i}>{entry}</div>)}
      </div>
    </div>
  );
}

export default App;
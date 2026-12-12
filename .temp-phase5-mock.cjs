const http = require('node:http')

const participants = [
  { id: 'p1', name: 'Ana' },
  { id: 'p2', name: 'Luis' },
  { id: 'p3', name: 'Caro' },
  { id: 'p4', name: 'Diego' },
]
const groups = new Map()
let expenses = []
let createFailures = 1
let saveFailures = 1
let deleteFailures = 1
let balanceFailures = 1
let settlementFailures = 1
let delayExpenseReads = 1

function send(response, status, value) {
  response.setHeader('Access-Control-Allow-Origin', '*')
  if (status === 204) {
    response.writeHead(status)
    response.end()
    return
  }
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(value))
}

function getBalances() {
  const expense = expenses[0]
  const count = expense ? expense.splitParticipantIds.length : 0
  const baseShare = count ? Math.floor(expense.amountCents / count) : 0
  const remainder = count ? expense.amountCents % count : 0

  return participants.map((participant) => {
    const shareIndex = expense
      ? expense.splitParticipantIds.indexOf(participant.id)
      : -1
    return {
      participantId: participant.id,
      participantName: participant.name,
      amountPaidCents:
        expense?.payerId === participant.id ? expense.amountCents : 0,
      amountConsumedCents:
        shareIndex < 0
          ? 0
          : baseShare + (shareIndex < remainder ? 1 : 0),
    }
  })
}

const server = http.createServer((request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader(
    'Access-Control-Allow-Headers',
    'authorization, apikey, content-type, x-group-code',
  )
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')

  if (request.method === 'OPTIONS') {
    response.writeHead(204)
    response.end()
    return
  }

  const url = new URL(request.url, 'http://127.0.0.1:5180')
  const path = url.pathname.replace(/^\/functions\/v1/, '')
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', () => {
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}

    if (request.method === 'GET' && path === '/groups/recent') {
      return send(
        response,
        200,
        groups.has('local-demo')
          ? [{ code: 'local-demo', name: groups.get('local-demo').name }]
          : [],
      )
    }

    if (request.method === 'POST' && path === '/groups') {
      if (createFailures-- > 0) {
        return send(response, 500, { error: 'local create failure' })
      }
      const groupParticipants = body.participants.map((name, index) => ({
        id: `p${index + 1}`,
        name,
      }))
      groups.set('local-demo', {
        name: body.name,
        participants: groupParticipants,
      })
      return send(response, 200, {
        group: {
          code: 'local-demo',
          name: body.name,
          participants: body.participants,
        },
      })
    }

    if (request.method === 'POST' && path === '/groups/bad-code/join') {
      return send(response, 404, { error: 'not found' })
    }

    if (request.method === 'POST' && path === '/groups/valid-code/join') {
      groups.set('valid-code', {
        name: 'Grupo existente',
        participants,
      })
      return send(response, 200, {
        group: {
          code: 'valid-code',
          name: 'Grupo existente',
          participants: participants.map((participant) => participant.name),
        },
      })
    }

    if (request.method === 'GET' && path.startsWith('/groups/')) {
      const group = groups.get(path.slice('/groups/'.length))
      return group
        ? send(
            response,
            200,
            {
              group: {
                code: path.slice('/groups/'.length),
                name: group.name,
                participants: group.participants,
              },
            },
          )
        : send(response, 404, { error: 'not found' })
    }

    if (request.method === 'GET' && path === '/expenses') {
      if (delayExpenseReads-- > 0) {
        return setTimeout(() => send(response, 200, expenses), 500)
      }
      return send(response, 200, expenses)
    }

    if (request.method === 'POST' && path === '/expenses') {
      if (saveFailures-- > 0) {
        return send(response, 500, { error: 'local save failure' })
      }
      const expense = {
        id: 'expense-1',
        description: body.description,
        payerName:
          participants.find((participant) => participant.id === body.payerId)
            ?.name ?? 'Ana',
        amountCents: body.amountCents,
        participantCount: body.splitParticipantIds.length,
        createdByName: 'Local QA',
        createdAt: '2026-12-11T20:00:00.000Z',
        payerId: body.payerId,
        splitParticipantIds: body.splitParticipantIds,
      }
      expenses = [expense]
      return send(response, 200, { expense })
    }

    if (
      request.method === 'DELETE' &&
      path === '/expenses/expense-1'
    ) {
      if (deleteFailures-- > 0) {
        return send(response, 500, { error: 'local delete failure' })
      }
      expenses = []
      return send(response, 204)
    }

    if (request.method === 'GET' && path === '/balances') {
      if (balanceFailures-- > 0) {
        return send(response, 500, { error: 'local balance failure' })
      }
      return send(response, 200, getBalances())
    }

    if (request.method === 'GET' && path === '/settlements') {
      if (settlementFailures-- > 0) {
        return send(response, 500, { error: 'local settlement failure' })
      }
      const values = getBalances().map((balance) => ({
        name: balance.participantName,
        net: balance.amountPaidCents - balance.amountConsumedCents,
      }))
      const creditor = values.find((value) => value.net > 0)
      return send(
        response,
        200,
        creditor
          ? values
              .filter((value) => value.net < 0)
              .map((value, index) => ({
                id: `transfer-${index}`,
                debtorName: value.name,
                creditorName: creditor.name,
                amountCents: Math.abs(value.net),
              }))
          : [],
      )
    }

    return send(response, 404, { error: `unhandled ${request.method} ${path}` })
  })
})

server.listen(5180, '127.0.0.1', () => {
  console.log('Local mock Edge Functions listening on 127.0.0.1:5180')
})

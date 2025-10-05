'use client'

import { useState, useEffect, useCallback } from 'react'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  CheckCircle,
  Circle,
  Server,
  AlertTriangle,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import getAccessibleServersSimple from '@/api/v1/client/getAccessibleServersSimple'
import getAccessibleServers from '@/api/v1/client/getAccessibleServers'
import getPlan from '@/api/v1/billing/getPlan'
import openTicket from '@/api/v1/billing/openTicket'

interface SimpleServerData {
  main_external_id: string
  is_main_suspended: boolean
  accessible_external_id: string[]
}

interface ServerData {
  object: 'server'
  attributes: {
    server_owner: boolean
    identifier: string
    internal_id: number
    external_id: string | null
    uuid: string
    name: string
    description: string
    limits: {
      memory: number
      swap: number
      disk: number
      io: number
      cpu: number
      threads: number | null
      oom_disabled: boolean
    }
    status: string | null
    is_suspended: boolean
    is_installing: boolean
    is_transferring: boolean
    default_allocation: {
      ip: string
      ip_alias: string | null
      port: number
    }
  }
}

interface PlanData {
  product_name: string
  cpu: string
  disk: string
  memory: string
  swap: string
  regdate: string
  email: string
  paymentmethod: string
  recurringamount: string
  billingcycle: string
  nextduedate: string
  termination_date: string | null
  domainstatus: string
}

export function TicketForm() {
  const { data: user } = useUserStore()
  const [projects, setProjects] = useState<SimpleServerData[]>([])
  const [servers, setServers] = useState<ServerData[]>([])
  const [selectedProject, setSelectedProject] = useState<string | null>(null)
  const [selectedServer, setSelectedServer] = useState<string | null>(null)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [planData, setPlanData] = useState<PlanData | null>(null)
  const [ticketSubmitted, setTicketSubmitted] = useState(false)
  const [ticketDetails, setTicketDetails] = useState<{
    ticket_number: string
    access_code: string
  } | null>(null)

  const loadProjects = useCallback(async () => {
    if (!user?.token) return

    try {
      setLoading(true)
      const response = await getAccessibleServersSimple(user.token)
      // Sort by highest main_external_id first
      const sortedProjects = response.data.sort(
        (a, b) => parseInt(b.main_external_id) - parseInt(a.main_external_id)
      )
      setProjects(sortedProjects)
    } catch (error) {
      console.error('Failed to load projects:', error)
      toast.error('Failed to load projects')
    } finally {
      setLoading(false)
    }
  }, [user?.token])

  const loadServers = useCallback(
    async (projectId: string) => {
      if (!user?.token) return

      try {
        const response = await getAccessibleServers(user.token, projectId)
        // Filter out servers with null external_id
        const validServers = response.data.filter(
          (server) => server.attributes.external_id !== null
        ) as ServerData[]
        setServers(validServers)
      } catch (error) {
        console.error('Failed to load servers:', error)
        toast.error('Failed to load servers')
      }
    },
    [user?.token]
  )

  const loadPlanData = useCallback(
    async (projectId: string) => {
      if (!user?.token) return

      try {
        const response = await getPlan(user.token, projectId)
        setPlanData(response)
      } catch (error) {
        // Plan data is optional, don't show error
        console.error('Failed to load plan data:', error)
      }
    },
    [user?.token]
  )

  // Load projects on mount
  useEffect(() => {
    if (user?.token) {
      loadProjects()
    }
  }, [user?.token, loadProjects])

  // Load servers when project is selected
  useEffect(() => {
    if (selectedProject && user?.token) {
      loadServers(selectedProject)
      loadPlanData(selectedProject)
    }
  }, [selectedProject, user?.token, loadServers, loadPlanData])

  // Auto-select server if only one available
  useEffect(() => {
    if (servers.length === 1 && !selectedServer) {
      const firstServer = servers[0].attributes.external_id
      if (firstServer) {
        setSelectedServer(firstServer)
      }
    }
  }, [servers, selectedServer])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedServer || !subject.trim() || !message.trim()) {
      toast.error('Please fill in all fields')
      return
    }

    if (!user?.token) {
      toast.error('Authentication required')
      return
    }

    try {
      setSubmitting(true)
      const response = await openTicket(user.token, {
        external_id: selectedServer,
        subject: subject.trim(),
        message: message.trim(),
      })

      setTicketSubmitted(true)
      setTicketDetails({
        ticket_number: response.ticket_number,
        access_code: response.access_code,
      })

      toast.success('Ticket submitted successfully!', {
        description: `Ticket #${response.ticket_number} has been created`,
      })
    } catch (error) {
      console.error('Failed to submit ticket:', error)
      toast.error(
        error instanceof Error ? error.message : 'Failed to submit ticket'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const selectedServerData = servers.find(
    (s) => s.attributes.external_id === selectedServer
  )
  const isServerOwner = selectedServerData?.attributes.server_owner

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-4">
        <h1 className="text-3xl font-bold mb-2">Ticket</h1>
        <p className="text-muted-foreground">
          Submit a support ticket on billing.
        </p>
      </div>

      {/* Info Alert */}
      <div className="mb-6 border border-blue-500/50 bg-blue-500/10 dark:bg-blue-500/20 px-4 py-2.5 rounded-md whitespace-nowrap overflow-x-auto flex items-start gap-2 text-sm">
        <div className="text-blue-800 dark:text-blue-300">
          <strong>Note:</strong> This will open a ticket on{' '}
          <a
            href="https://foxomy.com/billing/submitticket.php?step=2&deptid=2"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            https://foxomy.com/billing
          </a>
          {planData && (
            <>
              {' '}
              and send an email to <strong>{planData.email}</strong>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Project Selection */}
          <div className="space-y-4">
            <h2 className="text-xl font-medium">Select Project</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {projects.map((project) => (
                <div
                  key={project.main_external_id}
                  className={`cursor-pointer border-1 rounded-lg p-4 transition-all bg-card ${
                    selectedProject === project.main_external_id
                      ? 'border-blue-500 bg-blue-500/10 dark:bg-blue-500/20'
                      : 'border-border hover:border-muted-foreground bg-background'
                  }`}
                  onClick={() => {
                    setSelectedProject(project.main_external_id)
                    setSelectedServer(null)
                    setTicketSubmitted(false)
                  }}
                >
                  <div className="flex items-center space-x-3">
                    <div className="mt-0.5">
                      {selectedProject === project.main_external_id ? (
                        <CheckCircle className="h-5 w-5 text-blue-500" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div
                      className={`p-2 rounded-full ${
                        selectedProject === project.main_external_id
                          ? 'bg-blue-500/20'
                          : 'bg-muted'
                      }`}
                    >
                      <Server
                        className={`h-5 w-5 ${
                          selectedProject === project.main_external_id
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-muted-foreground'
                        }`}
                      />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-base">
                        Project #{project.main_external_id}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {project.accessible_external_id.length} server
                        {project.accessible_external_id.length !== 1 ? 's' : ''}
                        {project.is_main_suspended && ' • Suspended'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Server Selection */}
          {selectedProject && servers.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-medium">Select Server</h2>
              <div className="grid grid-cols-1 gap-2">
                {servers.map((server) => (
                  <div
                    key={server.attributes.external_id}
                    className={`cursor-pointer border-1 rounded-lg p-4 transition-all bg-card ${
                      selectedServer === server.attributes.external_id
                        ? 'border-green-500 bg-green-500/10 dark:bg-green-500/20'
                        : 'border-border hover:border-muted-foreground bg-background'
                    }`}
                    onClick={() =>
                      setSelectedServer(server.attributes.external_id)
                    }
                  >
                    <div className="flex items-center space-x-3">
                      <div className="mt-0.5">
                        {selectedServer === server.attributes.external_id ? (
                          <CheckCircle className="h-5 w-5 text-green-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div
                        className={`p-2 rounded-full ${
                          selectedServer === server.attributes.external_id
                            ? 'bg-green-500/20'
                            : 'bg-muted'
                        }`}
                      >
                        <Server
                          className={`h-5 w-5 ${
                            selectedServer === server.attributes.external_id
                              ? 'text-green-600 dark:text-green-400'
                              : 'text-muted-foreground'
                          }`}
                        />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-base">
                          {server.attributes.name}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {server.attributes.external_id} •{' '}
                          {server.attributes.limits.memory}MB RAM
                          {server.attributes.is_suspended && ' • Suspended'}
                          {!server.attributes.server_owner && ' • Not Owner'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Non-owner Alert */}
          {selectedServer && !isServerOwner && planData && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                This ticket will be submitted on behalf of {planData.email}
              </AlertDescription>
            </Alert>
          )}

          {/* Ticket Form */}
          {selectedServer && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <h2 className="text-xl font-medium">Ticket Details</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-medium">
                      Email
                    </label>
                    <Input
                      id="email"
                      value={planData?.email || ''}
                      readOnly
                      className=" bg-card cursor-not-allowed"
                      placeholder="Loading..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="subject" className="text-sm font-medium">
                      Subject
                    </label>
                    <Input
                      id="subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder=""
                      required
                      className="bg-card"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium">
                    Message
                  </label>
                  <Textarea
                    id="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder=""
                    rows={6}
                    required
                    className="bg-card min-h-48"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={submitting} className="px-8">
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Ticket'
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Success Alert */}
          {ticketSubmitted && ticketDetails && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                <strong>Ticket submitted successfully!</strong>
                Ticket Number: #{ticketDetails.ticket_number}
                <br />
                <Link
                  href={`https://foxomy.com/billing/viewticket.php?tid=${ticketDetails.ticket_number}&c=${ticketDetails.access_code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  {`https://foxomy.com/billing/viewticket.php?tid=${ticketDetails.ticket_number}&c=${ticketDetails.access_code}`}
                </Link>
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </div>
  )
}

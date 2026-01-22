"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import VariablesTab from "./VariablesTab";
import RulesTab from "./RulesTab";
import TemplatesTab from "./TemplatesTab";

export default function AdminPage() {
    return (
        <div className="container mx-auto py-10">
            <h1 className="text-4xl font-bold mb-8">Architect Dashboard</h1>

            <Tabs defaultValue="variables" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="variables">Variable Bank</TabsTrigger>
                    <TabsTrigger value="logic">Logic Flow</TabsTrigger>
                    <TabsTrigger value="templates">Template Editor</TabsTrigger>
                </TabsList>

                <TabsContent value="variables">
                    <Card>
                        <CardHeader>
                            <CardTitle>Variable Bank</CardTitle>
                            <CardDescription>
                                Manage your metaphors, identities, and sensations here.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <VariablesTab />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="logic">
                    <Card>
                        <CardHeader>
                            <CardTitle>Logic Flow</CardTitle>
                            <CardDescription>
                                Define the rules that govern the Script Wizard.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <RulesTab />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="templates">
                    <Card className="border-0 shadow-none">
                        <CardContent className="p-0">
                            <TemplatesTab />
                        </CardContent>
                    </Card>
                </TabsContent>

            </Tabs>
        </div>
    );
}

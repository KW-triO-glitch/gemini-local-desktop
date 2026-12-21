using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
Console.InputEncoding = Console.OutputEncoding = new UTF8Encoding(false);
while(Console.ReadLine() is string line) {
 var request = JsonSerializer.Deserialize<Input>(line)!;
 var tree = CSharpSyntaxTree.ParseText(request.source);
 if(request.validate){
   var errors=tree.GetDiagnostics().Where(d=>d.Severity==DiagnosticSeverity.Error).Take(5)
     .Select(d=>new {line=d.Location.GetLineSpan().StartLinePosition.Line+1,id=d.Id,message=d.GetMessage()});
   Console.WriteLine(JsonSerializer.Serialize(errors));
   continue;
 }
 var rows = new List<object>();
 foreach(var node in tree.GetRoot().DescendantNodes()){
   string? name=node switch {
    BaseTypeDeclarationSyntax t=>t.Identifier.ValueText,
    MethodDeclarationSyntax m=>m.Identifier.ValueText,
    ConstructorDeclarationSyntax c=>c.Identifier.ValueText,
    LocalFunctionStatementSyntax l=>l.Identifier.ValueText,
    PropertyDeclarationSyntax p=>p.Identifier.ValueText,
    VariableDeclaratorSyntax v when v.Parent?.Parent is FieldDeclarationSyntax=>v.Identifier.ValueText,
    InvocationExpressionSyntax i=>i.Expression switch {
      MemberAccessExpressionSyntax a=>a.Name.Identifier.ValueText,
      MemberBindingExpressionSyntax b=>b.Name.Identifier.ValueText,
      SimpleNameSyntax n=>n.Identifier.ValueText,_=>null},
    _=>null};
   if(string.IsNullOrEmpty(name))continue;
   var pos=node.GetLocation().GetLineSpan();
   var owner=node.Ancestors().OfType<BaseTypeDeclarationSyntax>().FirstOrDefault()?.Identifier.ValueText;
   var method=node.Ancestors().OfType<MethodDeclarationSyntax>().FirstOrDefault()?.Identifier.ValueText;
   rows.Add(new {name,owner,method,kind=node is InvocationExpressionSyntax?"call":node.Kind().ToString().Replace("Declaration",""),start=pos.StartLinePosition.Line+1,end=pos.EndLinePosition.Line+1});
 }
 Console.WriteLine(JsonSerializer.Serialize(new {request.path,rows}));
}
record Input(string path,string source,bool validate=false);
